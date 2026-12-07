import { memo, useState } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "../theme/theme";
import { radii, space, type } from "../theme/tokens";
import { Text } from "./text";

/**
 * The one field: eyebrow label, quiet fill, and a focus ring in the accent.
 * The border animates only through colour — no scale, no shadow games.
 */
export type FieldProps = TextInputProps & {
  label: string;
  /** Renders the label as the accessibility label instead of a visible hint. */
  secure?: boolean;
};

function FieldImpl({ label, secure = false, style, ...rest }: FieldProps) {
  const { palette } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text variant="label" color={focused ? "accent" : "muted"}>
        {label}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        secureTextEntry={secure}
        onFocus={(event) => {
          setFocused(true);
          rest.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          rest.onBlur?.(event);
        }}
        placeholderTextColor={palette.muted}
        style={[
          styles.input,
          {
            backgroundColor: palette.surface2,
            borderColor: focused ? palette.accent : palette.line,
            color: palette.ink,
          },
          style,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  input: {
    borderRadius: radii.field,
    borderWidth: 1,
    paddingHorizontal: space[4],
    paddingVertical: space[3] + 2,
    fontSize: type.field.size,
    lineHeight: type.field.lineHeight,
    fontFamily: type.field.family,
  },
});

export const Field = memo(FieldImpl);
