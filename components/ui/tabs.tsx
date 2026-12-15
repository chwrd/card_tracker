"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TabsContextValue {
  baseId: string;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const TabsContext = React.createContext<TabsContextValue | null>(null);

function useTabs() {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error("useTabs must be used within Tabs");
  return context;
}

function getTabIds(baseId: string, value: string) {
  const safeValue = encodeURIComponent(value);
  return {
    triggerId: `${baseId}-tab-${safeValue}`,
    panelId: `${baseId}-panel-${safeValue}`,
  };
}

function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === "function") {
        ref(node);
      } else {
        ref.current = node;
      }
    }
  };
}

interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
}

function Tabs({ defaultValue = "", value, onValueChange, className, children, ...props }: TabsProps) {
  const baseId = React.useId();
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const activeTab = value ?? internalValue;
  const setActiveTab = React.useCallback(
    (tab: string) => {
      if (value === undefined) {
        setInternalValue(tab);
      }
      onValueChange?.(tab);
    },
    [onValueChange, value]
  );

  const contextValue = React.useMemo(
    () => ({ baseId, activeTab, setActiveTab }),
    [activeTab, baseId, setActiveTab]
  );

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={cn("", className)} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

const TabsList = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, onKeyDown, ...props }, forwardedRef) => {
    const listRef = React.useRef<HTMLDivElement>(null);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) return;

      if (
        e.key !== "ArrowRight" &&
        e.key !== "ArrowLeft" &&
        e.key !== "Home" &&
        e.key !== "End"
      ) {
        return;
      }

      const list = listRef.current;
      if (!list) return;

      const targetTab = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        '[role="tab"]'
      );
      if (!targetTab || targetTab.closest('[role="tablist"]') !== list) return;

      const enabledTabs = Array.from(
        list.querySelectorAll<HTMLButtonElement>(
          '[role="tab"]:not(:disabled):not([aria-disabled="true"])'
        )
      ).filter((el) => el.closest('[role="tablist"]') === list);

      if (enabledTabs.length === 0) return;

      const currentIndex = enabledTabs.indexOf(targetTab);
      let nextIndex: number;

      if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = enabledTabs.length - 1;
      } else if (e.key === "ArrowRight") {
        nextIndex = currentIndex >= 0 ? (currentIndex + 1) % enabledTabs.length : 0;
      } else {
        nextIndex =
          currentIndex >= 0
            ? (currentIndex - 1 + enabledTabs.length) % enabledTabs.length
            : enabledTabs.length - 1;
      }

      const nextTab = enabledTabs[nextIndex];
      if (!nextTab) return;

      e.preventDefault();
      nextTab.focus();
      nextTab.click();
    };

    return (
      <div
        ref={mergeRefs(listRef, forwardedRef)}
        role="tablist"
        onKeyDown={handleKeyDown}
        className={cn(
          "inline-flex h-10 items-center justify-center rounded-lg border border-default bg-subtle p-1 text-muted-foreground",
          className
        )}
        {...props}
      />
    );
  }
);
TabsList.displayName = "TabsList";

interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
}

function TabsTrigger({
  value,
  className,
  type = "button",
  id,
  tabIndex,
  onClick,
  ...props
}: TabsTriggerProps) {
  const { baseId, activeTab, setActiveTab } = useTabs();
  const isActive = activeTab === value;
  const { triggerId, panelId } = getTabIds(baseId, value);

  return (
    <button
      type={type}
      role="tab"
      id={id ?? triggerId}
      aria-selected={isActive}
      aria-controls={panelId}
      tabIndex={tabIndex ?? (isActive ? 0 : -1)}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-md border px-3 py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
        isActive
          ? "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
          : "border-transparent text-muted-foreground hover:text-foreground",
        className
      )}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) {
          setActiveTab(value);
        }
      }}
      {...props}
    />
  );
}

interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
}

function TabsContent({ value, className, id, tabIndex, ...props }: TabsContentProps) {
  const { baseId, activeTab } = useTabs();
  if (activeTab !== value) return null;

  const { triggerId, panelId } = getTabIds(baseId, value);

  return (
    <div
      role="tabpanel"
      id={id ?? panelId}
      aria-labelledby={triggerId}
      tabIndex={tabIndex ?? 0}
      className={cn("mt-2 focus-visible:outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
