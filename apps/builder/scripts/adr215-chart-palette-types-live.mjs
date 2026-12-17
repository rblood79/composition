#!/usr/bin/env node
// 여섯 Chart 종류의 categorical/mono를 공통 live 하니스로 검증한다.
import { main } from "./adr215-chart-palette-live.mjs";
await main(["bar", "line", "area", "pie", "radar", "radial"]);
