import type { AccountChartView, BirthInput, BirthPlace, ChartSessionView, ReadingResponse, ReadingTask } from "@catan/protocol/astrology";
import { request } from "../../http.js";

export async function findPlaces(query:string,signal?:AbortSignal):Promise<readonly BirthPlace[]>{
  const response=await request<{places:BirthPlace[]}>(`/api/astrology/places?q=${encodeURIComponent(query)}`,signal?{signal}:undefined);
  return response.places;
}
export const createChart=(input:BirthInput,signal:AbortSignal):Promise<ChartSessionView>=>request("/api/astrology/charts",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input),signal});
export const fetchReading=(session:ChartSessionView,task:ReadingTask,signal:AbortSignal):Promise<ReadingResponse>=>request("/api/astrology/readings",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chartId:session.chartId,readToken:session.readToken,task}),signal});

export const loadAccountChart=(signal:AbortSignal)=>request<AccountChartView|null>("/api/astrology/profile",{signal});
export const saveAccountChart=(input:BirthInput,signal:AbortSignal)=>request<AccountChartView>("/api/astrology/profile",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(input),signal});
export const deleteAccountChart=()=>request<{ok:true}>("/api/astrology/profile",{method:"DELETE"});
