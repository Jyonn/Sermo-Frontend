import { useRef, useState } from "react";
import { api } from "../lib/api";
import { useI18n } from "../lib/language";
import type { DeliveryDocument } from "../lib/research";
import { formatResourceSize } from "../lib/researchResources";
import { uniqueDocuments } from "../lib/researchReimbursement";
import { ResearchFilePreview, ResearchLocalFilePreview, type ResearchFile } from "./ResearchFilePreview";

function FileLabel({ file }: { file: { name: string; size: number } }) {
  return <>
    <span className="material-symbols-outlined" aria-hidden="true">description</span>
    <span>{file.name}</span>
    <small>{formatResourceSize(file.size)}</small>
  </>;
}

export function WorkDocuments({ project, task, entry, files }: {
  project: number; task: string; entry: string; files?: DeliveryDocument[];
}) {
  const { t } = useI18n();
  const [preview, setPreview] = useState<ResearchFile>();
  const [error, setError] = useState(false);
  const [opening, setOpening] = useState<number>();
  if (!files?.length) return null;
  async function open(file: DeliveryDocument) {
    setOpening(file.id);
    setError(false);
    try {
      const result = await api.researchResourceAction<ResearchFile>(project, task, {
        action: "open_delivery", delivery_id: entry, resource_id: file.id,
      });
      setPreview(result);
    } catch { setError(true); }
    finally { setOpening(undefined); }
  }
  return <div className="lab-work-files">
    {files.map(file => <button className="lab-work-document" key={file.id} type="button"
      aria-busy={file.id === opening} disabled={!!opening} onClick={() => void open(file)}>
      <FileLabel file={file}/>
    </button>)}
    {error && <small role="alert">{t("lab.workUnavailable")}</small>}
    {preview && <ResearchFilePreview file={preview} onClose={() => setPreview(undefined)}/>}
  </div>;
}

export function WorkFiles({ files, update, disabled, review }: {
  files: File[]; update: (files: File[]) => void; disabled: boolean; review: boolean;
}) {
  const { t } = useI18n();
  const [preview, setPreview] = useState<File>();
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  function change(next: File[]) {
    if (next.length > 6) return setError(t("lab.workMultiple"));
    if (!uniqueDocuments(next)) return setError(t("lab.workDuplicate"));
    setError("");
    update(next);
  }
  return <div className="lab-work-files">
    {files.map((file, index) => <div key={index}>
      <button type="button" className="lab-work-document" onClick={() => setPreview(file)}>
        <FileLabel file={file}/>
      </button>
      <button type="button" className="lab-work-remove" disabled={disabled}
        aria-label={t("common.remove") + " " + file.name} onClick={() => change(files.filter(item => item !== file))}>
        <span className="material-symbols-outlined" aria-hidden="true">close</span>
      </button>
    </div>)}
    <input ref={picker} type="file" hidden multiple disabled={disabled} onChange={event => {
      const selected = Array.from(event.currentTarget.files || []);
      event.currentTarget.value = "";
      if (selected.length) change([...files, ...selected]);
    }}/>
    <button className="research-inline-action" disabled={disabled || files.length === 6} type="button"
      onClick={() => picker.current?.click()}>
      <span className="material-symbols-outlined" aria-hidden="true">attach_file</span>
      {t(review ? "lab.workFeedback" : "lab.workFiles")} · {files.length}/6
    </button>
    {error && <small role="alert">{error}</small>}
    {preview && <ResearchLocalFilePreview file={preview} onClose={() => setPreview(undefined)}/>}
  </div>;
}
