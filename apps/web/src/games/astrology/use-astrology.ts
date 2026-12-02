import { useEffect,useRef,useState } from "react";
import type { AccountChartView, BirthInput, BirthPlace, ChartSessionView, ReadingTask } from "@catan/protocol/astrology";
import { getAccount } from "../../auth-api.js";
import { setAccountCsrf } from "../../auth-headers.js";
import { ApiError } from "../../http.js";
import { createChart,deleteAccountChart,loadAccountChart,saveAccountChart } from "./api.js";
import { ReadingQueue,type ReadingState } from "./reading-queue.js";
export type { ReadingState } from "./reading-queue.js";

export function useAstrology(){
  const [session,setSession]=useState<ChartSessionView|null>(null);
  const [input,setInput]=useState<BirthInput|null>(null);
  const [place,setPlace]=useState<BirthPlace|null>(null);
  const [stage,setStage]=useState<"entry"|"birth"|"chart">("entry");
  const [busy,setBusy]=useState(false);
  const [boot,setBoot]=useState<"loading"|"ready"|"failed">("loading");
  const [attempt,setAttempt]=useState(0);
  const [signedIn,setSignedIn]=useState(false);
  const [error,setError]=useState<{message:string;code:string}|null>(null);
  const [task,selectTask]=useState<ReadingTask>("overview");
  const [reading,setReading]=useState<ReadingState>({status:"loading"});
  const [storageMessage,setStorageMessage]=useState("");
  const generation=useRef(0),birthRequest=useRef<AbortController|null>(null);
  const queue=useRef<ReadingQueue|null>(null);

  function open(view:AccountChartView){
    queue.current?.dispose();
    setSession(view.session);setInput(view.input);setPlace(view.session.place);
    selectTask("overview");setReading({status:"loading"});
    queue.current=new ReadingQueue(view.session,setReading,view.readings);
    setStorageMessage("");setStage("chart");
  }
  useEffect(()=>{
    const controller=new AbortController();
    let activeAccount:string|null|undefined;
    async function initialize(){
      setBoot("loading");setError(null);
      try{
        const login=await getAccount();
        if(controller.signal.aborted)return;
        activeAccount=login?.account.id??null;
        setAccountCsrf(login?.csrfToken??null);setSignedIn(!!login);
        if(login){
          const view=await loadAccountChart(controller.signal);
          if(controller.signal.aborted)return;
          if(view)open(view);
        }
        setBoot("ready");
      }catch(caught){if(!controller.signal.aborted){setBoot("failed");setError({code:"RESTORE_FAILED",message:caught instanceof Error?caught.message:"暂时无法读取星盘"});}}
    }
    void initialize();
    const refreshRestoredPage=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload();};
    const checkAccount=()=>{
      if(document.hidden||activeAccount===undefined)return;
      void getAccount().then(login=>{
        if(controller.signal.aborted)return;
        if((login?.account.id??null)!==activeAccount)window.location.reload();
        else setAccountCsrf(login?.csrfToken??null);
      }).catch(()=>{ /* A temporary network loss leaves the open chart readable. */ });
    };
    document.addEventListener("visibilitychange",checkAccount);
    window.addEventListener("pageshow",refreshRestoredPage);
    return ()=>{document.removeEventListener("visibilitychange",checkAccount);window.removeEventListener("pageshow",refreshRestoredPage);controller.abort();generation.current++;birthRequest.current?.abort();queue.current?.dispose();};
  },[attempt]);
  function setTask(next:ReadingTask){selectTask(next);queue.current?.select(next);}
  async function generate(next:BirthInput):Promise<void>{
    birthRequest.current?.abort();const controller=new AbortController();birthRequest.current=controller;
    const epoch=++generation.current;setBusy(true);setError(null);
    try{
      const view=signedIn?await saveAccountChart(next,controller.signal):{session:await createChart(next,controller.signal),input:next,readings:[]};
      if(epoch!==generation.current)return;
      open(view);
    }catch(caught){if(epoch===generation.current&&!controller.signal.aborted)setError({message:caught instanceof Error?caught.message:"星盘没有生成，请重试",code:caught instanceof ApiError?caught.code:"NETWORK"});}
    finally{if(epoch===generation.current)setBusy(false);}
  }
  function startBirth(){
    setInput(null);setPlace(null);
    setError(null);setStage("birth");
  }
  function edit(){generation.current++;birthRequest.current?.abort();queue.current?.dispose();queue.current=null;setBusy(false);setSession(null);setError(null);setStage("birth");}
  async function forget(){
    if(!signedIn||busy)return;
    setBusy(true);
    try{
      await deleteAccountChart();
      queue.current?.dispose();queue.current=null;setSession(null);
      setInput(null);setPlace(null);setStage("entry");setStorageMessage("");setError(null);
    }catch{setStorageMessage("账号星盘未能删除，请稍后重试。");}
    finally{setBusy(false);}
  }
  function retryReading(){
    if(reading.status==="failed"&&reading.code==="CHART_EXPIRED"&&input){
      if(signedIn){edit();setStage("entry");setAttempt(v=>v+1);}
      else void generate(input);
    }else queue.current?.select(task,true);
  }
  return {session,input,place,stage,setStage,busy,boot,reload:()=>setAttempt(v=>v+1),signedIn,error,task,setTask,reading,retryReading,startBirth,storageMessage,forget,generate,edit};
}
