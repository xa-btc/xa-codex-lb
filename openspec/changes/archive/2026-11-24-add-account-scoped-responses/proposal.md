# Add account-scoped Responses

## Why

XM needs to verify that the selected subscription accounts still match the server's API key assignment before it submits an agent review. Its routing settings depend on a versioned capability probe.

## What changes

Expose a public version probe and an authenticated, stateless text Responses endpoint. Reuse subscription routing, usage accounting and the operator's balancing policy for keys with a matching nonempty assigned pool.
