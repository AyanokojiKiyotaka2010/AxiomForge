# Metric definitions (JavaScript and TypeScript)

- **Code line:** holds at least one token outside a comment. **Comment line:** comment only. **Blank:** whitespace only.
- **Complexity:** 1 + `if`, loops, `case`, `catch`, ternary, `&&`, `||`, `??`, per function; nested functions count separately.
- **Nesting:** deepest stack of `if`, loop, `switch`, `try` in a function; `else if` adds no level.
- **Duplicate:** functions of 50+ tokens with identical token sequences (comments and layout ignored). Renamed copies are missed.
- **Fan-in / fan-out:** files that import this file / files it imports.
- **Possibly unused:** a non-exported function never called or referenced in its file. Methods are not reported.
- **Test link:** a test file (`test/`, `__tests__/`, `.test.`, `.spec.`) imports the source file directly.

Defaults: complexity 10, nesting 4, file 300 code lines, fan-out 12, fan-in 15.
