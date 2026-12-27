//go:build !(js && wasm)

package main

// main exists so `go vet` and `go test` work outside the browser build.
func main() {}
