import type { ComponentProps, JSX, ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface ChoiceToggleProps<T extends string> extends Pick<
  ComponentProps<typeof ToggleGroup>,
  "aria-label" | "aria-labelledby" | "className"
> {
  options: readonly T[];
  value: T;
  onValueChange: (value: T) => void;
  labelOf: (option: T) => ReactNode;
  itemClassName?: string;
}

/** 並んだボタンから、必ず 1 つを選ぶ切り替え。選ばない状態や複数の選択が要る所では ToggleGroup をそのまま使う。 */
export function ChoiceToggle<T extends string>({
  options,
  value,
  onValueChange,
  labelOf,
  itemClassName,
  ...props
}: ChoiceToggleProps<T>): JSX.Element {
  return (
    <ToggleGroup
      variant="outline"
      size="sm"
      value={[value]}
      onValueChange={(values) => {
        // 選択中の項目を押すと空になるので、そのときは変えない
        const next = options.find((option) => values.includes(option));
        if (next !== undefined) {
          onValueChange(next);
        }
      }}
      {...props}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option} value={option} className={itemClassName}>
          {labelOf(option)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
