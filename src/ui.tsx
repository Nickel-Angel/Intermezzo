import React from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  StyleSheet,
  TextInputProps,
} from "react-native";
import { Button, Divider } from "@rneui/themed";
import icons from "./icons.json";
import images from "./images.json";
export const c = {
  bg: "#151918",
  panel: "#202624",
  raised: "#2c3431",
  line: "#39433e",
  text: "#f3f5ef",
  dim: "#a2aea8",
  mint: "#a7e1ad",
  green: "#345540",
  danger: "#ffa691",
  gold: "#ffcf79",
};
export const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  spread: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
  },
  card: { backgroundColor: c.panel, borderRadius: 15, padding: 18, gap: 14 },
  title: { color: c.text, fontWeight: "700", fontSize: 18 },
  body: { color: c.text, fontSize: 15, lineHeight: 24 },
  dim: { color: c.dim, fontSize: 13, lineHeight: 20 },
  label: { color: c.mint, fontSize: 13, fontWeight: "600" },
  field: {
    color: c.text,
    borderColor: c.line,
    borderWidth: 1,
    borderRadius: 9,
    backgroundColor: c.bg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    lineHeight: 22,
    minHeight: 42,
  },
});
export function Picture({ name, size = 20 }: { name: string; size?: number }) {
  const uri = (images as Record<string, string>)[name];
  return uri ? (
    <Image
      source={{ uri }}
      resizeMode="contain"
      style={{ width: size, height: size }}
    />
  ) : null;
}
export function Line() {
  return <Divider color={c.line} />;
}
export type IconName = keyof typeof icons;
export function Glyph({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <Image
      accessible={false}
      source={{ uri: icons[name] }}
      resizeMode="contain"
      style={{ width: size, height: size }}
    />
  );
}
export function IconButton({
  name,
  label,
  on,
  large = false,
  active = false,
  disabled = false,
}: {
  name: IconName;
  label: string;
  on: () => void;
  large?: boolean;
  active?: boolean;
  disabled?: boolean;
}) {
  const [hovered, hover] = React.useState(false);
  return (
    <Button
      accessibilityLabel={label}
      onPress={() => on()}
      disabled={disabled}
      onHoverIn={() => hover(true)}
      onHoverOut={() => hover(false)}
      containerStyle={large ? { flex: 1 } : undefined}
      buttonStyle={{
        height: large ? 48 : 38,
        ...(large ? {} : { width: 38 }),
        paddingVertical: 0,
        paddingHorizontal: 0,
        borderRadius: 10,
        backgroundColor: active
          ? hovered
            ? "#406e50"
            : c.green
          : hovered
            ? "#414e47"
            : c.raised,
      }}
      disabledStyle={{ opacity: 0.42, backgroundColor: c.raised }}
    >
      <Glyph name={name} size={large ? 32 : 22} />
    </Button>
  );
}
export function Btn({
  title,
  on,
  active = false,
  primary = false,
  danger = false,
  disabled = false,
  wide = false,
  label,
}: {
  title: string;
  on: () => void;
  active?: boolean;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  wide?: boolean;
  label?: string;
}) {
  return (
    <Button
      title={title}
      accessibilityLabel={label || title}
      onPress={() => on()}
      disabled={disabled}
      containerStyle={wide ? { flex: 1 } : undefined}
      buttonStyle={{
        minHeight: 35,
        paddingVertical: 8,
        paddingHorizontal: 11,
        borderRadius: 9,
        backgroundColor: primary ? c.mint : active ? c.green : c.raised,
      }}
      disabledStyle={{ backgroundColor: c.raised, opacity: 0.5 }}
      disabledTitleStyle={{ color: c.dim }}
      titleStyle={{
        color: primary ? c.bg : danger ? c.danger : active ? c.mint : c.text,
        fontSize: 14,
        fontWeight: "600",
      }}
    />
  );
}
export function Field(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor="#8e9b94"
      selectionColor={c.mint}
      {...props}
      style={[
        s.field,
        props.multiline && { height: 108, textAlignVertical: "top" },
        props.style,
      ]}
    />
  );
}
export function Toggle({
  title,
  value,
  on,
}: {
  title: string;
  value: boolean;
  on: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={on}
      style={s.spread}
    >
      <Text style={[s.body, { flex: 1 }]}>{title}</Text>
      <View
        style={{
          backgroundColor: value ? c.mint : "#53605b",
          width: 40,
          borderRadius: 14,
          padding: 3,
          alignItems: value ? "flex-end" : "flex-start",
        }}
      >
        <View
          style={{
            width: 17,
            height: 17,
            borderRadius: 9,
            backgroundColor: value ? c.bg : c.text,
          }}
        />
      </View>
    </Pressable>
  );
}
export function Markdown({ text }: { text: string }) {
  return (
    <View style={{ gap: 5 }}>
      {text.split("\n").map((raw, i) => {
        const heading = raw.match(/^#{1,6}\s+/),
          quote = raw.startsWith(">");
        const line = raw
          .replace(/^(?:#{1,6}\s+|>\s?)/, "")
          .replace(/^(\s*)[-*+] /, "$1•  ");
        return (
          <Text
            selectable
            key={i}
            style={[
              s.body,
              heading && s.title,
              quote && {
                color: c.dim,
                borderLeftWidth: 3,
                borderColor: c.mint,
                paddingLeft: 10,
              },
            ]}
          >
            {line
              .split(
                /(\*\*.+?\*\*|__.+?__|\x60[^\x60]+\x60|\*[^*]+\*|_[^_]+_)/g,
              )
              .map((v, j) => {
                if (j % 2 === 0) return v;
                const bold = /^(\*\*|__)/.test(v),
                  code = v.charCodeAt(0) === 96;
                return (
                  <Text
                    key={j}
                    style={
                      bold
                        ? { fontWeight: "700" }
                        : code
                          ? { color: c.mint, backgroundColor: c.raised }
                          : { fontStyle: "italic" }
                    }
                  >
                    {bold ? v.slice(2, -2) : v.slice(1, -1)}
                  </Text>
                );
              })}
          </Text>
        );
      })}
    </View>
  );
}
