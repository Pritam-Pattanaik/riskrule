import React from 'react';
import { cn } from '../../lib/cn';

import { useLocation } from 'react-router-dom';
import { WorkspaceCookieChoices } from '../cookies/WorkspaceCookieChoices';

interface PageWrapperProps {
  children: React.ReactNode;
}


export default function PageWrapper({ children }: PageWrapperProps) {
  const location = useLocation();

  const scroll = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { scroll.current?.scrollTo({ top: 0, behavior: 'instant' }); }, [location.pathname]);
  return (
    <div ref={scroll} className="workspace-content min-h-0 min-w-0 flex-1 overflow-y-auto bg-canvas">
      <div key={location.pathname} className={cn("mx-auto w-full max-w-[1500px] min-w-0", location.pathname === '/app/ai-coach' ? "h-full" : "px-4 pb-12 pt-5 sm:px-6 sm:pt-6 xl:px-8")}>
        {children}
        <WorkspaceCookieChoices />
      </div>
    </div>
  );
}
