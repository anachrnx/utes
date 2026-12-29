#!/usr/bin/env -S just --justfile

set shell := ["bash", "-euo", "pipefail", "-c"]

# Zobrazí dostupné příkazy
default:
    @just --list

# Otevře místní stránku pro namluvení vypravěče filmu
namluvit *args:
    node scripts/namluvit.mjs {{args}}
