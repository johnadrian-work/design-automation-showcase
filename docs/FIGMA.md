# Figma data

Run `npm run figma` to write `dist/figma-data.json`.

The JSON contains primitive colours, numeric spacing and radius scales, and seven legacy brand semantic maps. Chronicle references resolve against its local palette before the master palette. Vatra V7 is excluded because it has no legacy semantic map. No empty brand maps are emitted.

An agent can use the Figma MCP to apply these values as variables. This repository does not contain a Figma connection, file identifier, or variable publishing automation. The script only produces data.
