# @mermaid-js/diagram-bpmn

The BPMN 2.0 diagram plugin for Mermaid v13: lexer, parser, notation rules, layout and SVG renderer for `bpmn`, plus the language facet at `@mermaid-js/diagram-bpmn/language`. It draws process, collaboration and conversation diagrams.

```
bpmn
  start s "Order"
  user task check "Check order"
  end e "Done"
  s --> check --> e
```

`mermaid` already includes it. Install it yourself only when you use `@mermaid-js/mermaid-base` (or `mermaid/slim`):

```js
import mermaid from '@mermaid-js/mermaid-base'; // or 'mermaid/slim'
import { bpmn } from '@mermaid-js/diagram-bpmn';

await mermaid.registerPlugins([bpmn]);
```

Register diagrams on the same `mermaid` instance you render with (`@mermaid-js/mermaid-base` and `mermaid/slim` each have their own default instance).
