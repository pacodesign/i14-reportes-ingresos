// Theme
export { ThemeProvider, useTheme, type ThemeMode } from './theme/ThemeProvider';
export { brandConfig, brandRaw, type BrandConfig } from './theme/brand.config';
export { createTheme, themeToCss, ACCENT_KEYS, PALETTE_TONES, type AccentKey } from './theme/createScheme';

// Layout (lenguaje de contenedores bento)
export { BentoGrid, type BentoGridProps } from './components/Bento/BentoGrid';
export { Tile, type TileProps, type TileSpan } from './components/Bento/Tile';

// Components
export { Icon, type IconProps } from './components/Icon/Icon';
export { Text, type TextProps, type TypeScale } from './components/Text/Text';
export { Button, type ButtonProps } from './components/Button/Button';
export { IconButton, type IconButtonProps } from './components/IconButton/IconButton';
export { TextField, type TextFieldProps } from './components/TextField/TextField';
export { Checkbox, type CheckboxProps } from './components/Checkbox/Checkbox';
export { Radio, type RadioProps } from './components/Radio/Radio';
export { Switch, type SwitchProps } from './components/Switch/Switch';
export { Chip, type ChipProps } from './components/Chip/Chip';
export { Card, type CardProps } from './components/Card/Card';
export { Badge, type BadgeProps } from './components/Badge/Badge';
export { Divider, type DividerProps } from './components/Divider/Divider';
export { Alert, type AlertProps, type AlertTone } from './components/Alert/Alert';
export { TopAppBar, type TopAppBarProps } from './components/TopAppBar/TopAppBar';
export { Tabs, type TabsProps, type TabItem } from './components/Tabs/Tabs';
export { Dialog, type DialogProps } from './components/Dialog/Dialog';
export { LinearProgress, CircularProgress } from './components/Progress/Progress';

export { Tag, type TagProps, type TagTone } from './components/Tag/Tag';
export { Breadcrumbs, type BreadcrumbItem } from './components/Breadcrumbs/Breadcrumbs';
export { Skeleton, type SkeletonProps } from './components/Skeleton/Skeleton';
export { EmptyState, type EmptyStateProps } from './components/EmptyState/EmptyState';
export { Popover, type PopoverProps } from './components/Popover/Popover';
export { NavigationList, type NavigationListProps, type NavItem } from './components/NavigationList/NavigationList';
export { Drawer, type DrawerProps } from './components/Drawer/Drawer';
export { SnackbarProvider, useSnackbar } from './components/Snackbar/Snackbar';
export { Select, type SelectProps, type SelectOption } from './components/Select/Select';
export { MessageBanner, InlineMessage, type MessageBannerProps, type MessageLevel } from './components/MessageBanner/MessageBanner';

export { Carousel, type CarouselProps, type CarouselItem } from './components/Carousel/Carousel';
export { Timeline, type TimelineItem } from './components/Timeline/Timeline';

// Consulta de datos (I-14)
export { DataTable, DataTableCellButton, type DataTableProps, type DataTableColumn, type DataTableRowKind, type DataTableCellButtonProps } from './components/DataTable/DataTable';
export { KpiTile, type KpiTileProps } from './components/KpiTile/KpiTile';
export { BarChart, type BarChartProps, type BarChartRow, type BarChartSeries } from './components/BarChart/BarChart';
export { SidePanel, type SidePanelProps } from './components/SidePanel/SidePanel';
export { FilterBar, type FilterBarProps } from './components/FilterBar/FilterBar';
export { SegmentedButton, type SegmentedButtonProps, type SegmentedOption } from './components/SegmentedButton/SegmentedButton';
export { MultiSelect, type MultiSelectProps, type MultiSelectOption } from './components/MultiSelect/MultiSelect';
export { FilterChipGroup, type FilterChipGroupProps, type FilterChipOption } from './components/FilterChipGroup/FilterChipGroup';

// Utils
export { cx } from './utils/cx';
export { LinkProvider, useLinkComponent, type LinkComponent } from './utils/LinkProvider';
