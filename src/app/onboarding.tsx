import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { useSettings } from "@/store/settings";
import { radius, spacing, useTheme } from "@/theme";

const SLIDES: {
  icon: keyof typeof Ionicons.glyphMap;
  titleKey: string;
  bodyKey: string;
}[] = [
  {
    icon: "document-text-outline",
    titleKey: "onboarding.s1Title",
    bodyKey: "onboarding.s1Body",
  },
  {
    icon: "shield-checkmark-outline",
    titleKey: "onboarding.s2Title",
    bodyKey: "onboarding.s2Body",
  },
  {
    icon: "cloud-offline-outline",
    titleKey: "onboarding.s3Title",
    bodyKey: "onboarding.s3Body",
  },
];

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const completeOnboarding = useSettings((s) => s.completeOnboarding);
  const [step, setStep] = useState(0);

  const finish = () => {
    completeOnboarding();
    router.replace("/(tabs)");
  };

  const slide = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.topRow}>
        <Button label={t("common.skip")} variant="ghost" onPress={finish} />
      </View>

      <View style={styles.center}>
        <View
          style={[styles.iconCircle, { backgroundColor: colors.surfaceAlt }]}
        >
          <Ionicons name={slide.icon} size={56} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          {t(slide.titleKey)}
        </Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          {t(slide.bodyKey)}
        </Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: i === step ? colors.primary : colors.border,
                },
              ]}
            />
          ))}
        </View>
        <Button
          label={isLast ? t("onboarding.start") : t("common.next")}
          onPress={() => (isLast ? finish() : setStep((s) => s + 1))}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, justifyContent: "space-between" },
  topRow: { alignItems: "flex-end" },
  center: {
    alignItems: "center",
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  iconCircle: {
    width: 112,
    height: 112,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 24, fontWeight: "800", textAlign: "center" },
  body: { fontSize: 16, textAlign: "center", lineHeight: 24 },
  footer: { gap: spacing.lg },
  dots: { flexDirection: "row", justifyContent: "center", gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
});
