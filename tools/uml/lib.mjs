// Minimal draw.io (mxGraph) XML builder for classic UML diagrams.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '&#xa;');

const FONT = 'fontFamily=Helvetica;fontSize=12;';

export const S = {
  actor: `shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;${FONT}`,
  usecase: `ellipse;whiteSpace=wrap;html=1;${FONT}`,
  boundary: `rounded=0;whiteSpace=wrap;html=1;verticalAlign=top;align=center;fontStyle=1;fillColor=none;spacingTop=6;${FONT}fontSize=14;`,
  assoc: `endArrow=none;html=1;rounded=0;${FONT}`,
  include: `endArrow=open;endFill=0;dashed=1;html=1;rounded=0;endSize=10;${FONT}fontSize=11;labelBackgroundColor=#ffffff;`,
  dep: `endArrow=open;endFill=0;dashed=1;html=1;rounded=0;endSize=10;${FONT}fontSize=11;labelBackgroundColor=#ffffff;`,
  navAssoc: `endArrow=open;endFill=0;html=1;rounded=0;endSize=10;${FONT}fontSize=11;labelBackgroundColor=#ffffff;`,
  composition: `endArrow=open;endFill=0;startArrow=diamondThin;startFill=1;startSize=16;endSize=10;html=1;rounded=0;${FONT}fontSize=11;labelBackgroundColor=#ffffff;`,
  aggregation: `endArrow=open;endFill=0;startArrow=diamondThin;startFill=0;startSize=16;endSize=10;html=1;rounded=0;${FONT}fontSize=11;labelBackgroundColor=#ffffff;`,
  realize: `endArrow=block;endFill=0;dashed=1;html=1;rounded=0;endSize=12;${FONT}`,
  classBox: `verticalAlign=top;align=left;overflow=fill;html=1;whiteSpace=wrap;${FONT}`,
  package: `shape=folder;fontStyle=1;spacingTop=3;tabHeight=24;tabPosition=left;html=1;whiteSpace=nowrap;verticalAlign=top;align=left;spacingLeft=8;fillColor=none;${FONT}`,
  component: `html=1;dropTarget=0;whiteSpace=wrap;${FONT}`,
  componentIcon: `shape=module;jettyWidth=8;jettyHeight=4;html=1;`,
  iface: `ellipse;html=1;whiteSpace=wrap;labelPosition=right;verticalLabelPosition=middle;align=left;verticalAlign=middle;spacingLeft=4;${FONT}fontStyle=2;`,
  lifeline: `shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;dropTarget=0;collapsible=0;recursiveResize=0;outlineConnect=0;portConstraint=eastwest;size=40;${FONT}`,
  actorLifeline: `shape=umlLifeline;participant=umlActor;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;dropTarget=0;collapsible=0;recursiveResize=0;verticalAlign=top;spacingTop=36;outlineConnect=0;portConstraint=eastwest;size=40;${FONT}`,
  activation: `html=1;points=[];perimeter=orthogonalPerimeter;outlineConnect=0;fillColor=#FFFFFF;`,
  msg: `html=1;verticalAlign=bottom;endArrow=block;endFill=1;rounded=0;${FONT}fontSize=11;`,
  ret: `html=1;verticalAlign=bottom;endArrow=open;endFill=0;dashed=1;rounded=0;endSize=8;${FONT}fontSize=11;`,
  async: `html=1;verticalAlign=bottom;endArrow=open;endFill=0;rounded=0;endSize=8;${FONT}fontSize=11;`,
  selfMsg: `html=1;align=left;spacingLeft=4;endArrow=block;endFill=1;rounded=0;${FONT}fontSize=11;`,
  frame: `shape=umlFrame;whiteSpace=wrap;html=1;width=60;height=22;boundedLbl=1;verticalAlign=middle;align=left;spacingLeft=6;fillColor=none;fontStyle=1;${FONT}fontSize=11;`,
  guard: `text;html=1;align=left;verticalAlign=top;fontStyle=2;${FONT}fontSize=11;`,
  sep: `endArrow=none;dashed=1;html=1;rounded=0;dashPattern=8 4;`,
  note: `shape=note;whiteSpace=wrap;html=1;backgroundOutline=1;size=14;fillColor=#FFF9DB;strokeColor=#B59F3B;align=left;spacingLeft=8;spacingRight=6;${FONT}fontSize=11;`,
  noteLink: `endArrow=none;dashed=1;html=1;rounded=0;strokeColor=#B59F3B;`,
  state: `rounded=1;whiteSpace=wrap;html=1;arcSize=30;${FONT}`,
  composite: `swimlane;fontStyle=1;align=center;verticalAlign=top;childLayout=none;horizontal=1;startSize=28;rounded=1;arcSize=6;html=1;fillColor=none;${FONT}`,
  initial: `ellipse;html=1;fillColor=#000000;strokeColor=#000000;`,
  final: `ellipse;html=1;shape=endState;fillColor=#000000;strokeColor=#000000;`,
  flowFinal: `shape=sumEllipse;perimeter=ellipsePerimeter;whiteSpace=wrap;html=1;backgroundOutline=1;`,
  trans: `endArrow=open;endFill=0;html=1;rounded=1;endSize=10;${FONT}fontSize=11;labelBackgroundColor=#ffffff;`,
  action: `rounded=1;whiteSpace=wrap;html=1;arcSize=40;${FONT}`,
  decision: `rhombus;html=1;whiteSpace=wrap;${FONT}fontSize=10;`,
  bar: `html=1;fillColor=#000000;strokeColor=none;`,
  node: `shape=cube;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;darkOpacity=0.05;darkOpacity2=0.1;size=14;verticalAlign=top;align=left;spacingLeft=10;spacingTop=4;${FONT}`,
  artifact: `shape=note;whiteSpace=wrap;html=1;size=12;backgroundOutline=1;${FONT}fontSize=11;`,
  edgeLabel: `edgeLabel;resizable=0;html=1;${FONT}fontSize=11;`,
  title: `text;html=1;align=left;verticalAlign=middle;fontStyle=1;${FONT}fontSize=16;`,
};

export class Diagram {
  constructor(name) {
    this.name = name;
    this.cells = [];
    this.n = 2;
  }
  id() {
    return 'c' + this.n++;
  }
  v(label, x, y, w, h, style, parent = '1') {
    const id = this.id();
    this.cells.push(
      `<mxCell id="${id}" value="${esc(label)}" style="${esc(style)}" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`,
    );
    return id;
  }
  /** Edge between cells, or free edge when src/tgt are [x,y] points. */
  e(src, tgt, label, style, opts = {}) {
    const id = this.id();
    const s = Array.isArray(src) ? '' : ` source="${src}"`;
    const t = Array.isArray(tgt) ? '' : ` target="${tgt}"`;
    let geo = '';
    if (Array.isArray(src)) geo += `<mxPoint x="${src[0]}" y="${src[1]}" as="sourcePoint"/>`;
    if (Array.isArray(tgt)) geo += `<mxPoint x="${tgt[0]}" y="${tgt[1]}" as="targetPoint"/>`;
    if (opts.points?.length)
      geo += `<Array as="points">${opts.points.map(([x, y]) => `<mxPoint x="${x}" y="${y}"/>`).join('')}</Array>`;
    const st = style + (opts.extra ?? '');
    this.cells.push(
      `<mxCell id="${id}" value="${esc(label)}" style="${esc(st)}" edge="1" parent="1"${s}${t}><mxGeometry relative="1" as="geometry">${geo}</mxGeometry></mxCell>`,
    );
    if (opts.srcLabel) this.edgeLabel(id, opts.srcLabel, -1);
    if (opts.tgtLabel) this.edgeLabel(id, opts.tgtLabel, 1);
    return id;
  }
  edgeLabel(edgeId, text, pos) {
    const id = this.id();
    const align = pos < 0 ? 'align=left;verticalAlign=bottom;' : 'align=right;verticalAlign=bottom;';
    this.cells.push(
      `<mxCell id="${id}" value="${esc(text)}" style="${esc(S.edgeLabel + align)}" vertex="1" connectable="0" parent="${edgeId}"><mxGeometry x="${pos * 0.75}" relative="1" as="geometry"><mxPoint x="${pos < 0 ? 6 : -6}" y="-6" as="offset"/></mxGeometry></mxCell>`,
    );
  }
  xml() {
    return `<mxfile host="Electron" agent="VioRefiner docs" version="24.7.17" type="device">
  <diagram id="${esc(this.name.replace(/\W+/g, '-'))}" name="${esc(this.name)}">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" pageWidth="1600" pageHeight="1200" background="#FFFFFF" math="0" shadow="0">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        ${this.cells.join('\n        ')}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
`;
  }
  save(path) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, this.xml(), 'utf8');
  }
}

/* ---------- UML class box ---------- */
export function classLabel(name, attrs = [], ops = [], stereo = '', abstract = false) {
  const h = (t) => esc(t).replace(/&#xa;/g, '<br/>');
  const head =
    `<p style="margin:0px;margin-top:4px;text-align:center;">` +
    (stereo ? `<span style="font-size:11px;">«${h(stereo)}»</span><br/>` : '') +
    `<b>${abstract ? `<i>${h(name)}</i>` : h(name)}</b></p>`;
  const hr = `<hr size="1" style="border-style:solid;"/>`;
  const sec = (lines) =>
    `<p style="margin:0px;margin-left:6px;margin-right:4px;">${lines.map(h).join('<br/>')}</p>`;
  let html = head + hr + sec(attrs.length ? attrs : ['']);
  if (ops !== null) html += hr + sec(ops.length ? ops : ['']);
  return html;
}
export function classHeight(attrs = [], ops = [], stereo = '') {
  const line = 16;
  return (
    (stereo ? 42 : 28) +
    Math.max(attrs.length, 1) * line +
    10 +
    (ops === null ? 0 : Math.max(ops.length, 1) * line + 10)
  );
}
export function addPackage(d, label, x, y, w, h) {
  const tab = Math.round(label.length * 7.4 + 26);
  return d.v(label, x, y, w, h, S.package + `tabWidth=${tab};`);
}
export function addClass(d, x, y, w, name, attrs, ops = [], stereo = '') {
  const h = classHeight(attrs, ops, stereo);
  const longest = Math.max(name.length * 8, ...[...attrs, ...(ops ?? [])].map((s) => s.length * 6.7));
  w = Math.max(w, Math.ceil((longest + 22) / 10) * 10);
  const id = d.v(classLabel(name, attrs, ops, stereo), x, y, w, h, S.classBox);
  return { id, x, y, w, h };
}

/* ---------- Component ---------- */
export function addComponent(d, x, y, w, h, name, stereo = 'component', parent = '1') {
  const id = d.v(
    `<span style="font-size:11px;">«${esc(stereo)}»</span><br/><b>${esc(name)}</b>`,
    x,
    y,
    w,
    h,
    S.component + 'verticalAlign=middle;',
    parent,
  );
  d.v('', w - 26, 6, 18, 20, S.componentIcon, id);
  return id;
}

/* ---------- Sequence diagram engine ---------- */
export function sequence(d, { title, participants, steps, x0 = 40, y0 = 60, gap = 190, width = 150 }) {
  if (title) d.v(title, x0, 10, 900, 30, S.title);
  const pos = {};
  participants.forEach((p, i) => {
    pos[p.id] = { cx: x0 + i * gap + width / 2, x: x0 + i * gap, p };
  });
  let y = y0 + 70;
  const frames = [];
  const later = [];
  const span = {};
  const touch = (pid, yy) => {
    const s = (span[pid] ??= { min: yy, max: yy });
    s.min = Math.min(s.min, yy);
    s.max = Math.max(s.max, yy);
  };
  for (const s of steps) {
    if (s.frag) {
      frames.push({ kind: s.frag, guard: s.guard, span: s.span, y: y - 4, seps: [] });
      y += 34;
      continue;
    }
    if (s.else !== undefined) {
      const f = frames[frames.length - 1];
      f.seps.push({ y: y, guard: s.else });
      y += 30;
      continue;
    }
    if (s.end) {
      const f = frames.pop();
      const [a, b] = f.span;
      const left = pos[a].x - 20 - frames.length * 8;
      const right = pos[b].x + width + 20 + frames.length * 8;
      const fy = f.y;
      const fh = y - fy + 6;
      later.push(() => {
        d.v(f.kind, left, fy, right - left, fh, S.frame);
        if (f.guard) d.v(`[${f.guard}]`, left + 66, fy + 2, 400, 20, S.guard);
        for (const sp of f.seps) {
          d.e([left, sp.y], [right, sp.y], '', S.sep);
          d.v(`[${sp.guard}]`, left + 8, sp.y + 2, 400, 20, S.guard);
        }
      });
      y += 18;
      continue;
    }
    if (s.note) {
      const p = pos[s.on];
      d.v(s.note, p.cx + 14, y - 6, s.w ?? 200, s.h ?? 36, S.note);
      y += (s.h ?? 36) + 8;
      continue;
    }
    const a = pos[s.from];
    const b = pos[s.to];
    touch(s.from, y);
    touch(s.to, s.from === s.to ? y + 22 : y);
    if (s.from === s.to) {
      d.e([a.cx + 5, y], [a.cx + 5, y + 22], s.label, S.selfMsg, {
        points: [
          [a.cx + 45, y],
          [a.cx + 45, y + 22],
        ],
      });
      y += 44;
      continue;
    }
    const style = s.type === 'return' ? S.ret : s.type === 'async' ? S.async : S.msg;
    const dir = b.cx > a.cx ? 1 : -1;
    d.e([a.cx + dir * 5, y], [b.cx - dir * 5, y], s.label, style);
    y += 34;
  }
  const end = y + 20;
  participants.forEach((p) => {
    const st = p.actor ? S.actorLifeline : S.lifeline;
    const label = p.stereo
      ? `<span style="font-size:10px;">«${esc(p.stereo)}»</span><br/>${esc(p.label)}`
      : esc(p.label);
    // lifelines first in z-order: unshift
    const id = 'l' + p.id;
    const lw = p.actor ? 30 : width;
    const lx = p.actor ? pos[p.id].cx - 15 : pos[p.id].x;
    d.cells.unshift(
      `<mxCell id="${id}" value="${esc(label)}" style="${esc(st)}" vertex="1" parent="1"><mxGeometry x="${lx}" y="${y0}" width="${lw}" height="${end - y0}" as="geometry"/></mxCell>`,
    );
    // activation bar spanning first..last message of this participant
    const sp = span[p.id];
    if (!p.actor && p.activate !== false && sp) {
      d.cells.splice(
        participants.length,
        0,
        `<mxCell id="a${p.id}" value="" style="${esc(S.activation)}" vertex="1" parent="1"><mxGeometry x="${pos[p.id].cx - 5}" y="${sp.min - 8}" width="10" height="${sp.max - sp.min + 16}" as="geometry"/></mxCell>`,
      );
    }
  });
  later.forEach((f) => f());
  return end;
}
