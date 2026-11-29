# Incremental native builds

## Why

Dashboard edits currently repeat Python dependency analysis and native toolchain configuration.

## What Changes

Reuse compiler and backend packaging caches, collect the current frontend files at assembly, and provide an explicit clean build.
