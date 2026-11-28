import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Player, type PlayerRef} from '@remotion/player';
import {Audio, staticFile} from 'remotion';
import type {WebDemoSpec} from '../motion/WebDemoScene';

type Cue = {start: number; end: number};
type Props = {spec: WebDemoSpec; captions: Cue[]; title: string};
type Spotlight = {startFrame: number; dim: number};
type Project = {
  slug: string; fps: number; frames: number; width: number; height: number;
  baseHash: string; revision: number; spotlight: Spotlight; props: Props;
  limits: {minStart: number; maxStart: number; minDim: number; maxDim: number};
};

async function request(method = 'GET', body?: unknown) {
  const response = await fetch('/project', {method,
    ...(body ? {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {})});
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}

export function mount(Renderer: React.ComponentType<Props>) {
  const Preview: React.FC<Props> = props => <><Renderer {...props}/><Audio src={staticFile('voice.mp3')}/></>;
  const App = () => {
    const [project, setProject] = useState<Project>();
    const [draft, setDraft] = useState<Spotlight>();
    const [startText, setStartText] = useState('');
    const [frame, setFrame] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState('Đang mở dự án…');
    const player = useRef<PlayerRef>(null);
    const opened = Boolean(project);
    useEffect(() => {
      request().then((data: Project) => {
        setProject(data);
        setDraft(data.spotlight);
        setStartText(String(data.spotlight.startFrame));
        setStatus(data.revision ? `Đã mở bản chỉnh sửa ${data.revision}.` : 'Đang dùng cấu hình gốc.');
      }).catch(error => setStatus(error.message));
    }, []);
    useEffect(() => {
      const p = player.current;
      if (!p) return;
      const update = () => setFrame(p.getCurrentFrame());
      const start = () => setPlaying(true);
      const stop = () => setPlaying(false);
      p.addEventListener('frameupdate', update);
      p.addEventListener('play', start);
      p.addEventListener('pause', stop);
      p.addEventListener('ended', stop);
      return () => {
        p.removeEventListener('frameupdate', update);
        p.removeEventListener('play', start);
        p.removeEventListener('pause', stop);
        p.removeEventListener('ended', stop);
      };
    }, [opened]);
    const props = useMemo(() => project && draft && ({
      ...project.props,
      spec: {...project.props.spec, highlight: {...project.props.spec.highlight, ...draft}},
    }), [project, draft]);
    if (!project || !draft || !props) return <header><h1>Motion Workbench</h1><p role="status">{status}</p></header>;
    const {limits, frames, fps} = project;
    const dirty = draft.startFrame !== project.spotlight.startFrame || draft.dim !== project.spotlight.dim;
    const validStart = startText !== '' && Number(startText) === draft.startFrame;
    const pct = (value: number) => 100 * value / frames;
    const block = (start: number, duration: number, kind: string, key?: number) =>
      <div className={`clip ${kind}`} key={key} style={{left: `${pct(start)}%`, width: `${pct(duration)}%`}}/>;
    const track = (label: string, blocks: React.ReactNode, readOnly = true) =>
      <><span>{label}{readOnly && <small> · khóa</small>}</span>
        <div className="axis" aria-label={readOnly ? `${label} (chỉ đọc)` : label}>
          {blocks}<div className="cursor" style={{left: `${pct(frame)}%`}}/>
        </div></>;
    async function save() {
      if (!project || !draft) return;
      setBusy(true);
      try {
        const saved = await request('PUT', {baseHash: project.baseHash, revision: project.revision, spotlight: draft});
        setProject({...project, spotlight: saved.spotlight, revision: saved.revision});
        setStatus(`Đã lưu bản chỉnh sửa ${saved.revision}.`);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error));
      } finally { setBusy(false); }
    }
    return <>
      <header><div><h1>Motion Workbench</h1><small>{project.slug} · {fps} fps · {frames} khung</small></div>
        <button className="primary" disabled={!dirty || busy || !validStart} onClick={save}>{busy ? 'Đang lưu…' : 'Lưu chỉnh sửa'}</button></header>
      <main className="grid">
        <section className="preview" aria-label="Xem trước">
          <div className="scene-preview" data-testid="scene-preview">
            <Player ref={player} component={Preview} inputProps={props} durationInFrames={frames}
              numberOfSharedAudioTags={1}
              compositionWidth={project.width} compositionHeight={project.height} fps={fps} style={{width:'100%',height:'100%'}}/>
          </div>
        </section>
        <aside className="pane">
          <h2>Vệt sáng</h2>
          <label className="field">Khung bắt đầu
            <input type="number" min={limits.minStart} max={limits.maxStart} step={1} value={startText} disabled={busy}
              aria-invalid={!validStart}
              onChange={event => {
                setStartText(event.currentTarget.value);
                const value = Number(event.currentTarget.value);
                if (Number.isInteger(value) && value >= limits.minStart && value <= limits.maxStart) {
                  setDraft({...draft, startFrame: value});
                }
              }}/>
          </label>
          <label className="field">Độ tối <strong>{Math.round(draft.dim * 100)}%</strong>
            <input aria-label="Độ tối" type="range" min={limits.minDim} max={limits.maxDim} step={0.01} value={draft.dim} disabled={busy}
              onChange={event => setDraft({...draft, dim: Number(event.currentTarget.value)})}/>
          </label>
          <p className="muted">Camera, lời thuyết minh và phụ đề giữ mốc hiện có.</p>
          <p className="status" role="status">{!validStart ? `Chọn khung từ ${limits.minStart} đến ${limits.maxStart}.`
            : (dirty && !busy ? 'Có thay đổi chưa lưu. ' : '') + status}</p>
        </aside>
        <section className="timeline">
          <div className="title-row"><h2>Timeline</h2><output htmlFor="playhead">Khung {frame} · {(frame/fps).toFixed(2)} s</output></div>
          <div className="transport">
            <button onClick={() => player.current?.toggle()}>{playing ? 'Tạm dừng' : 'Phát'}</button>
            <input id="playhead" aria-label="Playhead" type="range" min={0} max={frames-1} value={frame}
              onChange={event => {
                const next = Number(event.currentTarget.value);
                player.current?.pause();
                player.current?.seekTo(next);
                setFrame(next);
              }}/>
          </div>
          <div className="tracks">
            {track('Camera', block(props.spec.camera.startFrame, props.spec.camera.endFrame - props.spec.camera.startFrame,'camera'))}
            {track('Vệt sáng', block(draft.startFrame,30,'spot'),false)}
            {track('Phụ đề', props.captions.map((cue,i)=>block(cue.start*fps,(cue.end-cue.start)*fps,'captions',i)))}
            {track('Thuyết minh', block(0,frames,'voice'))}
          </div>
        </section>
      </main>
    </>;
  };
  createRoot(document.getElementById('app')!).render(<App/>);
}
