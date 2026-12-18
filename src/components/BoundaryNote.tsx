import type { ReactNode } from "react";

/** 一处权威的完整边界说明，其余位置只作短引用并可展开查看全文。 */
export const BOUNDARY_FULL_TEXT =
  "本网页提供线上占察，程序随机起轮，供暂时没有实体木轮者使用；使用实体木轮请依所依仪轨操作。占察结果不替代医疗、法律、财务等专业判断，也不可代替就医、心理咨询、法律意见等现实帮助。木轮动画、随机结果与词义小注不是原典文字；经文条目按原典呈现，不保证应验，也不构成对个人现实的断言。严肃修持请依原典与正规佛教机构指导。";

export const BOUNDARY_SHORT_TEXT =
  "本网页提供线上占察，程序随机起轮；结果不替代医疗、法律、财务等专业判断，也不构成对个人现实的断言。";

export const BOUNDARY_RECORD_NOTE =
  "说明：线上程序起轮记录，不替代实体木轮、专业判断或正规修持指导。";

interface Props {
  short?: string;
  plain?: boolean;
  className?: string;
  children?: ReactNode;
}

export function BoundaryNote({
  short = BOUNDARY_SHORT_TEXT,
  plain = false,
  className,
  children,
}: Props) {
  return (
    <div
      className={`full-disclaimer boundary-note${plain ? " boundary-note-plain" : ""}${className ? ` ${className}` : ""}`}
    >
      <span className="seal">边界</span>
      <div className="boundary-note-body">
        <p>{short}</p>
        <details className="boundary-details">
          <summary>完整边界说明</summary>
          <p>{BOUNDARY_FULL_TEXT}</p>
        </details>
        {children}
      </div>
    </div>
  );
}
