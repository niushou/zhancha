import { Component, lazy, Suspense, type ReactNode } from 'react';
import type { WheelSpec } from './ThreeWheelTray';

const ThreeWheelTray = lazy(() => import('./ThreeWheelTray').then((module) => ({ default: module.ThreeWheelTray })));

interface Props {
  wheels: WheelSpec[];
  rolling?: boolean;
  rollingIds?: string[];
  label: string;
  className?: string;
}

interface BoundaryProps {
  children: ReactNode;
  label: string;
  className?: string;
}

// 懒加载失败或渲染异常时的错误边界：保留占察流程，给出可读说明。
class WheelTrayBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div
          className={`three-wheel-stage three-wheel-error ${this.props.className ?? ''}`}
          role="alert"
          aria-label={`${this.props.label}：三维木轮加载失败`}
        >
          <span className="three-wheel-caption" aria-hidden="true">木轮暂未能显形</span>
          <p>三维木轮加载或渲染失败，请刷新页面重试；占察流程与文字记录不受影响。</p>
          <button type="button" className="btn btn-outline" onClick={() => window.location.reload()}>
            刷新页面重试
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AsyncWheelTray(props: Props) {
  return (
    <WheelTrayBoundary label={props.label} className={props.className}>
      <Suspense fallback={<div className={`three-wheel-stage three-wheel-loading ${props.className ?? ''}`} role="status">木轮正在显形…</div>}>
        <ThreeWheelTray {...props} />
      </Suspense>
    </WheelTrayBoundary>
  );
}
