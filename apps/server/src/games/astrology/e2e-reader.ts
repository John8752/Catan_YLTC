// Only imported by the isolated e2e server; production never supplies synthetic readings.
import type { AstrologyReader } from "./ai.js";
import { parseReading } from "./ai.js";
export const e2eAstrologyReader:AstrologyReader={async read(packet){
  const first=packet.knowledge[0]!;
  return parseReading(JSON.stringify({title:packet.task==="overview"?"找到属于自己的表达节奏":"听见自己更细微的需要",sections:[{id:"your-rhythm",title:"给自己的节奏一点位置",text:"这是一份隔离浏览器验收使用的示例解读。你可以留意，在怎样的相处中，你更愿意表达自己的想法，又有哪些时候，你需要先给自己一点安静的空间。星盘提供了一个观察的角度，具体的感受仍然由你来确认。",factIds:first.factIds,knowledgeIds:[first.id]}],reflectionQuestion:"在哪一种环境里，你最容易自在地表达自己的想法？"}),packet);
}};
