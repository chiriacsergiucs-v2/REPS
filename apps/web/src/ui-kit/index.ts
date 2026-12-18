// Public surface of the UI kit (FLOW 05 components.md §2; ADR-022 revision RV2-022). The kit may import src/shared
// and the i18n module, never a domain or src/app (tests/architecture/boundaries.test.ts).
export { Banner, type BannerProps } from './Banner.tsx';
export { BottomSheet, type BottomSheetProps } from './BottomSheet.tsx';
export { Button, type ButtonProps } from './Button.tsx';
export { Card, type CardProps } from './Card.tsx';
export { Checkbox, type CheckboxProps } from './Checkbox.tsx';
export { Chip, type ChipProps } from './Chip.tsx';
export { ChoiceGroup, type ChoiceGroupProps } from './ChoiceGroup.tsx';
export { ConfirmDialog, type ConfirmDialogProps } from './ConfirmDialog.tsx';
export { ConflictPanel, type ConflictPanelProps } from './ConflictPanel.tsx';
export { DateStepper, type DateStepperProps } from './DateStepper.tsx';
export { afterDialogClosed, Dialog, type DialogProps } from './Dialog.tsx';
export { ErrorSummary, FieldError, type ErrorSummaryProps } from './FieldError.tsx';
export { KitStateView, READY, type KitState } from './KitState.tsx';
export { Icon, ICON_NAMES, type IconName, type IconProps } from './Icon.tsx';
export { LeaveGuardContext, useLeaveGuard, type LeaveGuard, type LeaveGuardRegistry } from './LeaveGuard.tsx';
export { LineChart, type ChartPoint, type LineChartProps } from './LineChart.tsx';
export { ListRow, type ListRowProps } from './ListRow.tsx';
export { drawnFraction, MacroBar, type BarTone, type MacroBarProps } from './MacroBar.tsx';
export { MenuButton, type MenuButtonProps } from './MenuButton.tsx';
export { NumberField, type NumberFieldProps } from './NumberField.tsx';
export { ProgressRing, type ProgressRingProps, type RingTone } from './ProgressRing.tsx';
export { SaveStatus, type SaveState } from './SaveStatus.tsx';
export { DeniedState, EmptyState, LoadingState, StatusTag, type StatusTagProps } from './States.tsx';
export { StatTile, type StatTileProps, type Trend } from './StatTile.tsx';
export { TextField, type TextFieldProps } from './TextField.tsx';
export { ToastProvider, ToastRegion, useToast, type Toast } from './Toast.tsx';
export { WeekStrip, type WeekDay, type WeekStripProps } from './WeekStrip.tsx';
