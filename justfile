#!/usr/bin/env -S just --justfile

set shell := ["bash", "-euo", "pipefail", "-c"]

# Lists the available commands
default:
    @just --list

# Opens the local page for recording the film narrator
record *args:
    node scripts/record-narration.mjs {{args}}
