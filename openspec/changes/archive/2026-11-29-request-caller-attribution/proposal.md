# Request caller attribution

## Why

Operators need to distinguish CLI traffic, editor requests and background prewarms in Routing activity.

## What Changes

Show the reported client and request type from existing logs. Capture the executable basename and PID owning a direct Windows loopback connection when available, subject to the request log's sensitive metadata permission.
