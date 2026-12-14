export type ReportKind='daily'|'weekly'|'monthly';
export type ReportRule={reward_type?:string;amount:number};
export type ResearchProgress={id:string;user_id:number;body:string;created_at:string;edited_at?:string;can_edit?:boolean;can_delete?:boolean;reply_to?:string|null;report_kind?:ReportKind;period_start?:string;ai_slots?:number;thinking_slots?:number;waive_reward?:boolean;response_to?:number;resolved_at?:string;resolved_reply_id?:string};
export type ResearchStep = { id: string; title: string; done: boolean; changed_by?: number; changed_at?: string };
export type DeliveryDocument = { id: number; name: string; size: number };
export type ResearchDelivery = {
  files?: DeliveryDocument[]; feedback?: DeliveryDocument[];
  id: string; user_id: number; body: string; status: "pending" | "changes" | "accepted";
  created_at: string; note?: string; reviewer_id?: number; reviewed_at?: string; closed_at?: string;
};
export type ResearchTask = {requires_review?: boolean; deliveries?: ResearchDelivery[];steps?:ResearchStep[];deadline_alert?:boolean;reminded_on?:string;id:string;title:string;body:string;start:string;end:string|null;assignees:number[];status:'active'|'archived';reporting?:Partial<Record<ReportKind,ReportRule>>;progress:ResearchProgress[];removed_report_submissions?:{user_id:number;report_kind:ReportKind;period_start:string}[]};
export type ResearchMilestone={id:string;date:string;title:string;body:string};
export type ResearchReward={id:string;name:string;description:string};
export type ResearchTodo={id:string;title:string;kind:ReportKind|'response'|'reimbursement'|'review'|'revise';user_id?:number;task_id?:string;body?:string;progress_id?:string;period_start?:string};
export type ResearchAward={id:string;user_id:number;reward_type:string;amount:number;reason:string;created_at:string;updated_at?:string;source_id?:string;task_id?:string;origin?:'manual'|'report';editable?:boolean};
export type ResearchReimbursementItem={id:string;title:string;amount:string;currency:string;exchange_rate:string;exchange_rate_basis:number;cny_amount:string;payment_id:number;invoice_id:number;other_ids:number[];notes:string};
export type ClaimChange={status:string;at:string;user_id?:number;notes?:string;evidence?:number[]};
export type ResearchReimbursement={history?:ClaimChange[];reviewer_id?:number;id:string;user_id:number;title:string;start?:string;end?:string;amount:string;notes:string;items?:ResearchReimbursementItem[];evidence:number[];status:string;reviewer_note?:string;created_at:string;reviewed_at?:string;resubmitted_at?:string};
export type ResearchWorkflow={report_periods:Record<ReportKind,string>;reportable_task_ids:string[];milestones:ResearchMilestone[];reward_types:ResearchReward[];todos:ResearchTodo[];comment_awards:ResearchAward[];ledger:ResearchAward[];reimbursement_currencies?:string[];reimbursements:ResearchReimbursement[]};
export type ResearchSummary={pending?:ResearchTodo[];todo_count?:number;owner?:boolean;active_tasks?:number;next_due?:string|null;overdue?:number;id:number;chat_id?:number;title:string;status:'active'|'archived';start:string;end:string|null};
export type ResearchMember={id:number;name:string;owner:boolean;avatar_uri?:string;avatar_cache_key?:string;avatar_frame_style?:import('../types').AvatarFrameStyle};
export type ResearchProject=ResearchSummary&{chat_id:number;description:string;revision:number;members:ResearchMember[];tasks:ResearchTask[];pending_invitee_ids?:number[];workflow?:ResearchWorkflow};
export type ResearchResource={id:number;parent_id:number|null;kind:'folder'|'file'|'link';name:string;url?:string|null;size:number|null;creator_id:number;created_at:string;can_delete:boolean};
export type ResearchResourceSpace={items:ResearchResource[];writable:boolean};

export type ResearchSignal = { invitations?: number; change_token?: string; unread: number; latest: number | null };
export type ResearchNotice = {
  id: number; read: boolean; created_at: string; project_id: number; project_title: string;
  task_id?: string | null; task_title?: string | null; progress_id?: string | null;
  action: string; milestone_id?: string | null; delivery_id?: string | null; notice?: string | null; claim_id?: string | null; resource_id?: number | null;
  meeting_id?: string | null; revision: number; report_kind?: ReportKind | null; period_start?: string | null;
  actor: { user_id: number; name: string; avatar_uri?: string; avatar_cache_key?: string } | null;
};
export type ResearchFeed = ResearchSignal & { project_unread?: number; items: ResearchNotice[]; more: boolean };

export type ResearchInvitation = { id: number; title: string; inviter: string; expires_at: number };
export type ResearchDirectory = { projects: ResearchSummary[]; invitations: ResearchInvitation[] };
