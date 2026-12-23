package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val TacticalDarkColorScheme =
  darkColorScheme(
    primary = TacticalAmber,
    onPrimary = ObsidianBg,
    secondary = TacticalSteel,
    onSecondary = ObsidianBg,
    tertiary = TacticalOlive,
    background = ObsidianBg,
    onBackground = HudTextPrimary,
    surface = SmokedPanel,
    onSurface = HudTextPrimary,
    surfaceVariant = SmokedBorder,
    onSurfaceVariant = HudTextMuted,
    error = TacticalDanger,
    onError = HudTextPrimary,
  )

@Composable
fun MyApplicationTheme(
  content: @Composable () -> Unit,
) {
  MaterialTheme(
    colorScheme = TacticalDarkColorScheme,
    typography = Typography,
    content = content,
  )
}
