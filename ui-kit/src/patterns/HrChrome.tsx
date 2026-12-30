import styles from './HrChrome.module.css';

/** Classes for HR pages in `core/hr` (attendance registers, daily marking, settings). */
export const hrChrome = {
  /** Row above a register: month/day chooser, then actions; wraps on phones. */
  hrPageToolbar: styles.hrPageToolbar,
  /** Right-aligned actions inside `hrPageToolbar`. */
  hrPageToolbarEnd: styles.hrPageToolbarEnd,
  /** Sideways-scrolling frame around the month register table. */
  hrRegisterScroll: styles.hrRegisterScroll,
  /** Employee name column of the month register; stays put while scrolling. */
  hrRegisterNameCell: styles.hrRegisterNameCell,
  /** One day column of the month register (holds an `AttendanceCell`). */
  hrRegisterDayCell: styles.hrRegisterDayCell,
  /** Day header of the month register: day number over the weekday letter. */
  hrRegisterDayHead: styles.hrRegisterDayHead,
  /** Totals columns of the month register (right-aligned numbers). */
  hrRegisterTotalCell: styles.hrRegisterTotalCell,
  /** Daily attendance list: sizes its rows from its own width (container query). */
  hrDailyList: styles.hrDailyList,
  /** Line above the daily list (date · counts). */
  hrDailySummary: styles.hrDailySummary,
  /**
   * One employee on the daily list: one compact line (who | status | times | actions), two
   * tight lines when the list is narrower than 48rem.
   */
  hrDailyRow: styles.hrDailyRow,
  hrDailyRowWho: styles.hrDailyRowWho,
  hrDailyRowAvatar: styles.hrDailyRowAvatar,
  hrDailyRowName: styles.hrDailyRowName,
  /** Chips then code · designation under the name; the text part shrinks, chips wrap. */
  hrDailyRowMeta: styles.hrDailyRowMeta,
  /** The code · designation text inside `hrDailyRowMeta` (the part that truncates). */
  hrDailyRowMetaText: styles.hrDailyRowMetaText,
  hrDailyRowStatus: styles.hrDailyRowStatus,
  /** In/out times (or the read-only summary) column. */
  hrDailyRowControls: styles.hrDailyRowControls,
  /** Add to `hrDailyRowControls` when it holds a sentence: spans times + actions, wraps. */
  hrDailyRowControlsWide: styles.hrDailyRowControlsWide,
  /** Note and clear buttons, right-aligned. */
  hrDailyRowActions: styles.hrDailyRowActions,
  /** Row error spanning the whole row. */
  hrDailyRowError: styles.hrDailyRowError,
  /** Two-digit day box between − / + buttons. */
  hrDayInput: styles.hrDayInput,
  /** Small in/out time box on the daily list. */
  hrTimeInput: styles.hrTimeInput,
  /** Small status chip (on a `Badge`): Late, On leave, Not saved. */
  hrChip: styles.hrChip,
  /** 2rem icon button for dense rows; `hrIconButtonActive` when its value is set. */
  hrIconButtonSm: styles.hrIconButtonSm,
  hrIconButtonActive: styles.hrIconButtonActive,
  /** Small popover next to an icon button (the daily list's note). */
  hrNoteAnchor: styles.hrNoteAnchor,
  hrNotePanel: styles.hrNotePanel,
  /** On the Add employee "Add from your team" `FilterDropdown`: fits the modal, text truncates. */
  hrTeamPicker: styles.hrTeamPicker,
  /** Clickable mark in a month register cell (opens the day detail). */
  hrRegisterDayButton: styles.hrRegisterDayButton,
  /** Small muted source icon (hand / phone / fingerprint) beside a name or a punch row. */
  hrSourceIcon: styles.hrSourceIcon,
  /** Day detail drawer body: padded, scrolls on its own. */
  hrDayDrawer: styles.hrDayDrawer,
  /** Colour key for attendance marks. */
  hrLegend: styles.hrLegend,
  hrLegendItem: styles.hrLegendItem,
  /** Content of a `CalendarMonthGrid` day: number above the mark. */
  hrCalendarDay: styles.hrCalendarDay,
  hrCalendarDayNumber: styles.hrCalendarDayNumber,
  /** HR tab on the Profile page. */
  hrSettingsSection: styles.hrSettingsSection,
  /** Wrapper of the HR inbox bell, so the unread dot sits on its corner. */
  /** Join-request drawer (R4.14–R4.17): flex column filling `Drawer size="lg"`. */
  hrJoinDrawer: styles.hrJoinDrawer,
  /** Header: 56 px avatar · name over status chip and relative time · close button. */
  hrJoinDrawerHeader: styles.hrJoinDrawerHeader,
  /** The name / chip / time column of the header. */
  hrJoinDrawerTitle: styles.hrJoinDrawerTitle,
  /** 56 px size for the header `Avatar` or `hrJoinPhoto`. */
  hrJoinDrawerAvatar: styles.hrJoinDrawerAvatar,
  /** 32 px size for the table-row `Avatar` or `hrJoinPhoto`. */
  hrJoinRowAvatar: styles.hrJoinRowAvatar,
  /** The requester's photo `img`, round like an `Avatar`; pair with a size class above. */
  hrJoinPhoto: styles.hrJoinPhoto,
  /** Scrolling body between header and footer. */
  hrJoinDrawerBody: styles.hrJoinDrawerBody,
  /** "Contact" / "Request" section: overline title over rows. */
  hrJoinDrawerSection: styles.hrJoinDrawerSection,
  /** One label + value row, with an optional action (copy) on the right. */
  hrJoinDrawerRow: styles.hrJoinDrawerRow,
  /** Possible-match card on the brand-soft surface. */
  hrJoinMatchCard: styles.hrJoinMatchCard,
  /** Link to existing · Create new row inside the match card. */
  hrJoinMatchCardActions: styles.hrJoinMatchCardActions,
  /** Inline reject reason field (textarea + counter). */
  hrJoinReasonField: styles.hrJoinReasonField,
  /** Sticky footer: Reject · Approve, or Cancel · Confirm reject. */
  hrJoinDrawerFooter: styles.hrJoinDrawerFooter,
  /** Error / status text spanning the footer above its buttons. */
  hrJoinDrawerFooterText: styles.hrJoinDrawerFooterText,
  /** Table row that bulk approve skipped because of a possible match. */
  hrJoinRowSkipped: styles.hrJoinRowSkipped,
  /** Notices: a bordered list (people to choose, who read it) that scrolls inside itself. */
  hrNoticePicker: styles.hrNoticePicker,
  hrNoticeRecipient: styles.hrNoticeRecipient,
  /** Notices: the notice text, line breaks kept. */
  hrNoticeBody: styles.hrNoticeBody,
  /** Payslip template card: controls beside the live preview, stacked under 900 px. */
  hrPayslipLayout: styles.hrPayslipLayout,
  hrPayslipControls: styles.hrPayslipControls,
  /** Colour choices: one button per colour, a dot and its name. */
  hrPayslipSwatches: styles.hrPayslipSwatches,
  hrPayslipSwatch: styles.hrPayslipSwatch,
  hrPayslipSwatchDot: styles.hrPayslipSwatchDot,
  /** The show/hide switches, in columns as wide as the card allows. */
  hrPayslipSections: styles.hrPayslipSections,
  /** The preview column; `hrPayslipPreviewExpanded` makes it fill the window. */
  hrPayslipPreview: styles.hrPayslipPreview,
  hrPayslipPreviewExpanded: styles.hrPayslipPreviewExpanded,
  hrPayslipPreviewToolbar: styles.hrPayslipPreviewToolbar,
  /** Scrolls the page up and down inside the preview. */
  hrPayslipStage: styles.hrPayslipStage,
  /** The white sheet the preview frame sits on. */
  hrPayslipPaper: styles.hrPayslipPaper,
  hrPayslipFrame: styles.hrPayslipFrame,
} as const;
