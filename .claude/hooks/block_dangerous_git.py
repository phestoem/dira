#!/usr/bin/env python3
"""PreToolUse guardrail for Bash: block any git push that could reach main.

Fail closed. Exit 0 allows the command, exit 2 blocks it. A push is allowed
only when every part of it has been parsed and every target it can update is
known and is not main. Anything this script cannot follow (shell expansion,
subshells, wrappers, aliases, unknown options, config that rewrites the
target, a detached HEAD, an unknown directory) is blocked.

Commands that do not mention "push" (or a git alias that expands to push)
are allowed without parsing.
"""
import json
import os
import re
import shlex
import subprocess
import sys

MAIN = "main"
PUSH_WORD = re.compile(r"(?<![A-Za-z0-9_-])push(?![A-Za-z0-9_-])", re.I)
SEPARATORS = {";", "&&", "||", "|", "&", "|&", ";;", "\n"}
# Commands that read or print their arguments and never run them.
READ_ONLY = {"echo", "printf", "grep", "egrep", "fgrep", "rg", "cat", "head", "tail", "wc", "ls", "less", "true", "false", "test", "["}
WRAPPERS = {"command", "nohup", "time", "exec", "sudo", "env"}
SHELL_CHARS = re.compile(r"[$`*?\[\]{}~]")

GIT_GLOBAL_FLAGS = {"--no-pager", "-p", "--paginate", "-P", "--no-replace-objects", "--literal-pathspecs", "--no-optional-locks", "--glob-pathspecs", "--noglob-pathspecs", "--icase-pathspecs"}
# Push options that do not change which refs are updated.
PUSH_FLAGS = {"-f", "--force", "-u", "--set-upstream", "-n", "--dry-run", "-v", "--verbose", "-q", "--quiet", "--porcelain", "--progress", "--no-progress", "--no-verify", "--verify", "--atomic", "--no-atomic", "--thin", "--no-thin", "-4", "--ipv4", "-6", "--ipv6", "--force-with-lease", "--no-force-with-lease", "--force-if-includes", "--no-force-if-includes", "--signed", "--no-signed", "--no-recurse-submodules", "--tags", "--no-follow-tags", "--follow-tags"}
PUSH_VALUE_PREFIXES = ("--force-with-lease=", "--signed=", "--push-option=", "--recurse-submodules=check", "--recurse-submodules=no")


class Block(Exception):
    pass


def git(cwd, *args):
    try:
        out = subprocess.run(["git", "-C", cwd, *args], capture_output=True, text=True, timeout=10)
    except Exception as exc:
        raise Block(f"cannot run git in {cwd}: {exc}")
    return out.returncode, out.stdout.strip()


def config(cwd, key):
    code, out = git(cwd, "config", "--get", key)
    return out if code == 0 else ""


def push_aliases(cwd):
    """Alias names whose expansion mentions push."""
    if cwd is None:
        return set()
    code, out = git(cwd, "config", "--get-regexp", r"^alias\.")
    names = set()
    for line in out.splitlines() if code == 0 else []:
        name, _, value = line.partition(" ")
        if PUSH_WORD.search(value):
            names.add(name[len("alias."):])
    return names


def tokenize(cmd):
    cmd = cmd.replace("\\\n", "")
    lex = shlex.shlex(cmd, posix=True, punctuation_chars="();<>|&\n")
    lex.whitespace = " \t\r"
    lex.commenters = ""
    lex.whitespace_split = True
    try:
        return list(lex)
    except ValueError as exc:
        raise Block(f"cannot parse the command ({exc})")


def segments(tokens):
    seg = []
    for tok in tokens:
        if tok in SEPARATORS:
            yield seg
            seg = []
        elif tok in ("(", ")"):
            yield None  # subshell: cd inside it is not followed
            seg = []
        elif set(tok) <= set("<>&") and tok:
            if tok.startswith("<<"):
                yield None  # heredoc / herestring body is not parsed
                seg = []
                continue
            if seg and seg[-1].isdigit():
                seg.pop()
            seg.append("\0redirect")
        else:
            if seg and seg[-1] == "\0redirect":
                seg.pop()  # the redirect target
                continue
            seg.append(tok)
    if seg and seg[-1] == "\0redirect":
        seg.pop()
    yield seg


def target_is_main(ref):
    ref = ref[len("refs/heads/"):] if ref.startswith("refs/heads/") else ref
    ref = ref[len("heads/"):] if ref.startswith("heads/") else ref
    return ref.lower() == MAIN


def check_push(args, cwd):
    if cwd is None:
        raise Block("push from a directory that cannot be determined")
    code, _ = git(cwd, "rev-parse", "--git-dir")
    if code != 0:
        raise Block(f"push outside a git repository ({cwd})")
    code, remote_cfg = git(cwd, "config", "--get-regexp", r"^remote\..*\.(push|mirror)$")
    if code == 0 and remote_cfg:
        raise Block("a remote has push/mirror config; targets cannot be determined")
    code, cur = git(cwd, "symbolic-ref", "--short", "-q", "HEAD")
    cur = cur if code == 0 else ""

    positional, delete, i = [], False, 0
    while i < len(args):
        arg = args[i]
        if arg == "--":
            positional += args[i + 1:]
            break
        if arg.startswith("-"):
            if arg in ("-d", "--delete"):
                delete = True
            elif arg in ("--repo", "-o", "--push-option"):
                i += 1
                if arg == "--repo" and i < len(args):
                    positional.insert(0, args[i])
            elif arg.startswith("--repo="):
                positional.insert(0, arg.split("=", 1)[1])
            elif arg in PUSH_FLAGS or arg.startswith(PUSH_VALUE_PREFIXES):
                pass
            elif re.fullmatch(r"-[fuqvn]+", arg):
                pass
            else:
                raise Block(f"git push option {arg!r} is not known to the guardrail")
        else:
            positional.append(arg)
        i += 1

    refspecs = positional[1:]
    for item in positional:
        if SHELL_CHARS.search(item):
            raise Block(f"push argument {item!r} has shell or glob characters")

    if not refspecs:
        if delete:
            raise Block("--delete without a branch")
        if not cur:
            raise Block("implicit push from a detached HEAD")
        mode = (config(cwd, "push.default") or "simple").lower()
        if mode == "matching":
            raise Block("push.default=matching may push main")
        if mode == "nothing":
            return
        merge = config(cwd, f"branch.{cur}.merge")
        if target_is_main(cur) or (merge and target_is_main(merge)):
            raise Block(f"implicit push from {cur} (upstream {merge or 'none'}) targets main")
        if mode in ("upstream", "tracking") and not merge:
            raise Block("push.default=upstream with no upstream")
        return

    for spec in refspecs:
        spec = spec[1:] if spec.startswith("+") else spec
        if spec in ("", ":"):
            raise Block("matching refspec ':' may push main")
        if delete:
            target = spec
        elif ":" in spec:
            src, dst = spec.split(":", 1)
            if not dst or ":" in dst:
                raise Block(f"refspec {spec!r} has no single destination")
            target = dst
        else:
            if spec in ("HEAD", "@"):
                if not cur:
                    raise Block("HEAD is detached")
                target = cur
            elif re.search(r"[~^]|@\{", spec):
                raise Block(f"refspec {spec!r} has no destination git can name")
            else:
                target = spec
        if target_is_main(target):
            raise Block(f"refspec {spec!r} targets main")


def check(cmd, start_cwd):
    aliases = push_aliases(start_cwd)
    alias_re = re.compile(r"(?<![\w-])(" + "|".join(map(re.escape, aliases)) + r")(?![\w-])") if aliases else None
    if not PUSH_WORD.search(cmd) and not (alias_re and alias_re.search(cmd)):
        return
    cwd = start_cwd
    for seg in segments(tokenize(cmd)):
        if seg is None:
            raise Block("subshell or heredoc in a command that mentions push")
        mentions_push = any(PUSH_WORD.search(tok) for tok in seg) or (alias_re and any(alias_re.search(tok) for tok in seg))
        words = list(seg)
        git_env = False
        while words:
            if re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", words[0]):
                git_env = git_env or words[0].startswith("GIT_")
                words.pop(0)
            elif os.path.basename(words[0]) in WRAPPERS and not (len(words) > 1 and words[1].startswith("-")):
                words.pop(0)
            else:
                break
        if not words:
            continue
        head = os.path.basename(words[0])
        if head in ("cd", "pushd", "popd"):
            arg = words[1:] if head != "popd" else ["-"]
            if len(arg) == 1 and cwd is not None and arg[0] != "-" and not re.search(r"[$`*?\[\]{}]", arg[0]):
                cwd = os.path.normpath(os.path.join(cwd, os.path.expanduser(arg[0])))
            else:
                cwd = None  # cd -, bare cd, popd, or an expansion: directory unknown
            continue
        if head != "git":
            if mentions_push and head not in READ_ONLY:
                raise Block(f"{head!r} may run a push the guardrail cannot see")
            continue
        # git: global options
        rest, gcwd, tainted = words[1:], cwd, git_env
        while rest and rest[0].startswith("-"):
            opt = rest.pop(0)
            if opt == "-C" and rest:
                path = rest.pop(0)
                gcwd = None if (gcwd is None or "$" in path) else os.path.normpath(os.path.join(gcwd, os.path.expanduser(path)))
            elif opt in GIT_GLOBAL_FLAGS:
                pass
            elif opt in ("-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--config-env", "--super-prefix") and rest:
                rest.pop(0)
                tainted = True
            else:
                tainted = True  # --git-dir=..., --bare, unknown
        if not rest:
            continue
        sub = rest[0]
        if sub == "push" or (gcwd is not None and sub in push_aliases(gcwd)) or (gcwd is None and mentions_push):
            if sub != "push":
                raise Block(f"git {sub} may be a push the guardrail cannot follow")
            if tainted:
                raise Block("git push with -c, --git-dir, --work-tree or GIT_* environment")
            check_push(rest[1:], gcwd)


def main():
    raw = sys.stdin.read()
    try:
        data = json.loads(raw)
        cmd = data["tool_input"]["command"]
        if not isinstance(cmd, str):
            raise TypeError("command is not a string")
    except Exception as exc:
        raise Block(f"cannot read the hook input ({type(exc).__name__})")
    start = data.get("cwd") if isinstance(data.get("cwd"), str) and os.path.isdir(data.get("cwd")) else os.getcwd()
    check(cmd, start)


if __name__ == "__main__":
    try:
        main()
    except Block as exc:
        print(f"BLOCKED by guardrail (pushes that could reach main): {exc}", file=sys.stderr)
        sys.exit(2)
    except Exception as exc:
        print(f"BLOCKED by guardrail: internal error {type(exc).__name__}: {exc}", file=sys.stderr)
        sys.exit(2)
    sys.exit(0)
