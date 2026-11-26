import { Cross, RefreshCw } from "lucide-react-native";
import React from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";

import { toApiError } from "@/lib/errors";
import { colors, globalStyles, radius, spacing, typography } from "@/lib/theme";

export function BrandMark({ size = 28, tone = "light" }: { size?: number; tone?: "light" | "dark" }) {
  return (
    <View
      style={[
        styles.brandMark,
        { width: size, height: size },
        tone === "light" ? { backgroundColor: colors.white } : { backgroundColor: colors.navy },
      ]}
    >
      <Cross size={Math.round(size * 0.64)} color={tone === "light" ? colors.navy : colors.white} strokeWidth={2.6} />
    </View>
  );
}

export function PageHeader({
  title,
  subtitle,
  meta,
}: {
  title: string;
  subtitle?: string;
  meta?: string;
}) {
  return (
    <View style={styles.masthead}>
      <View style={globalStyles.between}>
        <View style={globalStyles.row}>
          <BrandMark size={26} />
          <Text style={styles.brandText}>MediConnect</Text>
        </View>
        {meta ? <Text style={styles.metaText}>{meta}</Text> : null}
      </View>
      <Text style={[typography.display, styles.mastheadTitle]}>{title}</Text>
      {subtitle ? <Text style={styles.mastheadSubtitle}>{subtitle}</Text> : null}
      <View style={styles.accentRule} />
    </View>
  );
}

export function Screen({
  children,
  header,
  refreshControl,
  contentStyle,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  refreshControl?: React.ReactElement;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={globalStyles.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[globalStyles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {header}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  style,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Card style={style}>
      <View style={globalStyles.between}>
        <View style={{ flex: 1 }}>
          <Text style={typography.subtitle}>{title}</Text>
          {subtitle ? <Text style={[typography.bodySmall, styles.mutedText, styles.subtitleSpacing]}>{subtitle}</Text> : null}
        </View>
        {action}
      </View>
      <View style={styles.sectionRule} />
      <View style={styles.sectionBody}>{children}</View>
    </Card>
  );
}

export function Heading({
  children,
  variant = "subtitle",
  style,
}: {
  children: React.ReactNode;
  variant?: "display" | "title" | "subtitle" | "body";
  style?: StyleProp<TextStyle>;
}) {
  return <Text style={[typography[variant], style]}>{children}</Text>;
}

export function BodyText({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[typography.body, styles.bodyText, style]}>{children}</Text>;
}

export function MutedText({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[typography.bodySmall, styles.mutedText, style]}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactElement;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = disabled || loading;
  const background =
    variant === "primary" ? colors.navy : variant === "secondary" ? colors.white : variant === "danger" ? colors.red : "transparent";
  const labelColor = variant === "primary" || variant === "danger" ? colors.white : colors.navy;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, borderColor: variant === "secondary" ? colors.line : background },
        variant === "ghost" && { borderColor: "transparent" },
        pressed && !isDisabled && { opacity: 0.82 },
        isDisabled && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} size="small" />
      ) : (
        <>
          {icon}
          <Text style={[styles.buttonLabel, { color: labelColor }, icon && { marginLeft: spacing.sm }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType = "default",
  autoCapitalize = "sentences",
  autoCorrect,
  multiline = false,
  error,
  helper,
  editable = true,
  maxLength,
  onSubmitEditing,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "phone-pad" | "numeric" | "decimal-pad" | "url";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  autoCorrect?: boolean;
  multiline?: boolean;
  error?: string | null;
  helper?: string;
  editable?: boolean;
  maxLength?: number;
  onSubmitEditing?: () => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={[typography.label, styles.fieldLabel]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={[
          styles.input,
          multiline && styles.multilineInput,
          error && styles.inputError,
          !editable && styles.inputDisabled,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.greyLight}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect ?? !secureTextEntry}
        multiline={multiline}
        editable={editable}
        maxLength={maxLength}
        onSubmitEditing={onSubmitEditing}
        blurOnSubmit={!multiline}
        returnKeyType={onSubmitEditing ? "search" : "done"}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
      {!error && helper ? <MutedText style={styles.fieldHelper}>{helper}</MutedText> : null}
    </View>
  );
}

export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={[typography.label, styles.fieldLabel]}>{label}</Text>
      <View style={styles.choiceRow}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              onPress={() => onChange(option.value)}
              style={[styles.choice, active && styles.choiceActive]}
            >
              <Text style={[styles.choiceLabel, active && styles.choiceLabelActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function KeyValue({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <View style={styles.keyValue}>
      <Text style={styles.keyLabel}>{label}</Text>
      <View style={{ flex: 1, alignItems: "flex-end" }}>
        {typeof value === "string" ? (
          <Text style={[styles.keyValueText, mono && styles.monoText]}>{value || "—"}</Text>
        ) : (
          value
        )}
      </View>
    </View>
  );
}

export function StatTile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <View style={styles.statTile}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {note ? <Text style={styles.statNote}>{note}</Text> : null}
    </View>
  );
}

export type BadgeTone = "neutral" | "blue" | "green" | "amber" | "red";

export function Badge({ label, tone = "neutral", mono = false }: { label: string; tone?: BadgeTone; mono?: boolean }) {
  const palette: Record<BadgeTone, { bg: string; fg: string }> = {
    neutral: { bg: colors.tint, fg: colors.grey },
    blue: { bg: colors.pale, fg: colors.navy },
    green: { bg: colors.greenPale, fg: colors.green },
    amber: { bg: colors.amberPale, fg: colors.amber },
    red: { bg: colors.redPale, fg: colors.red },
  };
  const colorsForTone = palette[tone];
  return (
    <View style={[styles.badge, { backgroundColor: colorsForTone.bg, borderColor: colorsForTone.fg }]}>
      <Text style={[styles.badgeText, { color: colorsForTone.fg }, mono && styles.monoText]}>{label}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase().replace(/[_-]+/g, " ");
  let tone: BadgeTone = "neutral";
  if (["confirmed", "completed", "active", "ready", "reviewed", "closed"].includes(normalized)) tone = "green";
  if (["requested", "checked in", "in consultation", "pending", "open"].includes(normalized)) tone = "blue";
  if (["cancelled", "revoked", "expired", "no show", "denied"].includes(normalized)) tone = "red";
  return <Badge label={normalized.replace(/\b\w/g, (letter) => letter.toUpperCase())} tone={tone} />;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[globalStyles.divider, style]} />;
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <Card>
      {Array.from({ length: lines }).map((_, index) => (
        <View key={index} style={[styles.skeletonLine, { width: index === lines - 1 ? "58%" : "100%" }]} />
      ))}
    </Card>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Card style={styles.stateCard}>
      <Text style={typography.subtitle}>{title}</Text>
      <MutedText style={styles.stateMessage}>{message}</MutedText>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant="secondary" style={styles.stateAction} /> : null}
    </Card>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const apiError = toApiError(error);
  return (
    <Card style={styles.stateCard}>
      <Text style={[typography.subtitle, { color: colors.red }]}>Could not load this section</Text>
      <MutedText style={styles.stateMessage}>{apiError.displayMessage}</MutedText>
      {onRetry ? (
        <Button label="Try again" onPress={onRetry} variant="secondary" icon={<RefreshCw size={16} color={colors.navy} />} style={styles.stateAction} />
      ) : null}
    </Card>
  );
}

export function AsyncContent({
  loading,
  error,
  isEmpty = false,
  emptyTitle = "Nothing here yet",
  emptyMessage = "New activity will appear here when it is available.",
  emptyActionLabel,
  onEmptyAction,
  onRetry,
  skeletonLines = 3,
  children,
}: {
  loading: boolean;
  error: unknown;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onRetry?: () => void;
  skeletonLines?: number;
  children: React.ReactNode;
}) {
  if (loading) return <Skeleton lines={skeletonLines} />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (isEmpty) {
    return <EmptyState title={emptyTitle} message={emptyMessage} actionLabel={emptyActionLabel} onAction={onEmptyAction} />;
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  brandMark: {
    borderRadius: radius,
    alignItems: "center",
    justifyContent: "center",
  },
  masthead: {
    backgroundColor: colors.navy,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.lg,
  },
  brandText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "600",
    marginLeft: spacing.sm,
  },
  metaText: {
    color: colors.pale,
    fontSize: 12,
  },
  mastheadTitle: {
    color: colors.white,
    marginTop: spacing.xl,
  },
  mastheadSubtitle: {
    color: colors.pale,
    fontSize: 14,
    lineHeight: 20,
    marginTop: spacing.sm,
    maxWidth: 520,
  },
  accentRule: {
    height: 3,
    width: 56,
    backgroundColor: colors.blue,
    marginTop: spacing.lg,
  },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  sectionRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginVertical: spacing.md,
  },
  sectionBody: {
    gap: spacing.md,
  },
  mutedText: {
    color: colors.grey,
  },
  subtitleSpacing: {
    marginTop: spacing.xs,
  },
  bodyText: {
    color: colors.navyInk,
  },
  button: {
    minHeight: 46,
    borderRadius: radius,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  field: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    color: colors.navy,
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius,
    backgroundColor: colors.white,
    color: colors.navyInk,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 15,
  },
  multilineInput: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  inputError: {
    borderColor: colors.red,
  },
  inputDisabled: {
    backgroundColor: colors.tint,
    color: colors.grey,
  },
  fieldError: {
    color: colors.red,
    fontSize: 12,
    marginTop: spacing.xs,
  },
  fieldHelper: {
    marginTop: spacing.xs,
  },
  choiceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  choice: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.white,
  },
  choiceActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  choiceLabel: {
    fontSize: 14,
    color: colors.grey,
  },
  choiceLabelActive: {
    color: colors.white,
    fontWeight: "600",
  },
  keyValue: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: 6,
  },
  keyLabel: {
    fontSize: 14,
    color: colors.grey,
    maxWidth: "45%",
  },
  keyValueText: {
    fontSize: 14,
    color: colors.navyInk,
    fontWeight: "500",
    textAlign: "right",
  },
  monoText: {
    letterSpacing: 0.4,
  },
  statTile: {
    flex: 1,
    minWidth: 140,
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius,
    padding: spacing.md,
  },
  statLabel: {
    fontSize: 12,
    color: colors.grey,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.navy,
    marginTop: spacing.xs,
  },
  statNote: {
    fontSize: 12,
    color: colors.grey,
    marginTop: spacing.xs,
  },
  badge: {
    borderWidth: 1,
    borderRadius: radius,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  skeletonLine: {
    height: 14,
    borderRadius: radius,
    backgroundColor: colors.tint,
    marginBottom: spacing.md,
  },
  stateCard: {
    alignItems: "flex-start",
  },
  stateMessage: {
    marginTop: spacing.sm,
  },
  stateAction: {
    marginTop: spacing.md,
  },
});
