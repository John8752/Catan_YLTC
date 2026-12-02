import type { BirthInput, ChartSessionView, ReadingResponse, ReadingTask } from "@catan/protocol/astrology";
import type { SqliteDatabase } from "../../database/sqlite-database.js";

export type ChartSnapshot = Pick<ChartSessionView, "chart" | "birthLabel" | "place" | "limits">;
type SavedReading = Omit<ReadingResponse,"chartId">;
export interface ProfileRecord {
  revision:string;
  input:BirthInput;
  snapshot:ChartSnapshot;
  readings:SavedReading[];
}
export class AstrologyProfiles {
  constructor(private database:SqliteDatabase) {}
  load(accountId:string):ProfileRecord|null {
    const row=this.database.db.prepare("SELECT revision,snapshot FROM astrology_profiles WHERE account_id=?").get(accountId);
    if(!row)return null;
    const stored=JSON.parse(String(row.snapshot)) as Pick<ProfileRecord,"input"|"snapshot">;
    const rows=this.database.db.prepare("SELECT content FROM astrology_readings WHERE revision=?").all(row.revision!);
    return {...stored,revision:String(row.revision),readings:rows.map(r=>JSON.parse(String(r.content)) as SavedReading)};
  }
  replace(accountId:string,revision:string,input:BirthInput,view:ChartSessionView) {
    const {chart,birthLabel,place,limits}=view;
    const json=JSON.stringify({input,snapshot:{chart,birthLabel,place,limits}});
    this.database.transaction(()=>{
      this.database.db.prepare("DELETE FROM astrology_profiles WHERE account_id=?").run(accountId);
      this.database.db.prepare("INSERT INTO astrology_profiles(account_id,revision,data_version,snapshot) VALUES(?,?,1,?)").run(accountId,revision,json);
    });
  }
  saveReading(revision:string,task:ReadingTask,content:SavedReading) {
    // A replaced or deleted chart cannot be revived by a late provider result.
    this.database.db.prepare(`INSERT INTO astrology_readings(revision,task,content)
      SELECT revision,?,? FROM astrology_profiles WHERE revision=?
      ON CONFLICT(revision,task) DO NOTHING`).run(task,JSON.stringify(content),revision);
  }
  remove(accountId:string) {
    this.database.db.prepare("DELETE FROM astrology_profiles WHERE account_id=?").run(accountId);
  }
}
