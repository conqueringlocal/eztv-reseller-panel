import { Component, Suspense, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';

class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div role="alert" className="mx-auto max-w-md p-8 space-y-4">
      <h1 className="text-xl font-semibold">This page couldn’t load</h1>
      <p>Please reload to get the latest dashboard files.</p>
      <Button onClick={() => window.location.reload()}>Reload page</Button>
    </div>;
    return this.props.children;
  }
}

export function PageLoadBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <PageErrorBoundary key={pathname}>
    <Suspense fallback={<div className="p-8 space-y-4"><p role="status">Loading page…</p><Button variant="outline" onClick={() => window.location.reload()}>Reload page</Button></div>}>
      {children}
    </Suspense>
  </PageErrorBoundary>;
}
