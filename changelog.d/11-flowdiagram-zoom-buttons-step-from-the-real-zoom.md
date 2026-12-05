---
type: Fixed
---
- **FlowDiagram zoom buttons step from the real zoom** - Zoom in and Zoom out
  stepped from a private copy of the zoom, so the first press after load landed
  on 1.2 (zooming out from a fit at 2.0) and Fit view or a wheel zoom were
  ignored. They now move 0.2 from the zoom the canvas has and stop at its
  limits. The `zoom` that `useFlowDiagram()` returns follows the canvas too
  (#839).
