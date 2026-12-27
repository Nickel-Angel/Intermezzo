import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { c, s, Glyph } from "./ui";

type Pick = {
  label: string;
  options: string[];
  selected: number;
  choose: (index: number) => void;
  left: number;
  top: number;
  width: number;
  height: number;
};
type Popup = { open: (data: Pick) => void; current?: string };
export const DropdownContext = createContext<Popup | null>(null);
const row = 38;

export function Dropdown<T extends number | string>({
  label,
  value,
  options,
  format = String,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  format?: (value: T) => string;
  onChange: (value: T) => void;
}) {
  const anchor = useRef<View>(null);
  const menu = useContext(DropdownContext)!;
  const expanded = menu.current === label;
  function open() {
    anchor.current?.measureInWindow((left, top, width, height) => {
      if (!width || !height) return;
      menu.open({
        label,
        options: options.map(format),
        selected: options.indexOf(value),
        choose: (i) => onChange(options[i]),
        left,
        top,
        width,
        height,
      });
    });
  }
  return (
    <View ref={anchor} collapsable={false}>
      <Pressable
        onPress={open}
        accessibilityLabel={label}
        accessibilityRole="combobox"
        accessibilityState={{ expanded }}
        accessibilityValue={{ text: format(value) }}
        style={({ pressed }) => [
          s.spread,
          {
            backgroundColor: pressed ? c.raised : c.bg,
            minHeight: 42,
            paddingHorizontal: 13,
            borderWidth: 1,
            borderRadius: 9,
            borderColor: expanded ? c.mint : c.line,
          },
        ]}
      >
        <Text
          style={[s.body, { fontWeight: "600", flex: 1 }]}
          numberOfLines={1}
        >
          {format(value)}
        </Text>
        <Glyph name="expand" size={18} />
      </Pressable>
    </View>
  );
}

export function useDropdown(width: number, height: number) {
  const [menu, setMenu] = useState<Pick>();
  const [cursor, highlight] = useState(0);
  const [hovered, hover] = useState(-1);
  const scroll = useRef<ScrollView>(null);
  const close = () => setMenu(undefined);
  useEffect(close, [width, height]);
  const provider: Popup = {
    current: menu?.label,
    open(data) {
      hover(-1);
      highlight(Math.max(0, data.selected));
      setMenu(data);
    },
  };
  const below = menu ? height - menu.top - menu.height - 14 : 0;
  const above = menu ? menu.top - 14 : 0;
  const ideal = menu ? Math.min(7, menu.options.length) * row + 10 : 0;
  const up = below < ideal && above > below;
  const listHeight = Math.min(ideal, Math.max(54, up ? above : below));
  const center = () =>
    scroll.current?.scrollTo({
      y: Math.max(0, (cursor + 0.5) * row - listHeight / 2),
      animated: false,
    });
  useEffect(() => {
    if (menu) center();
  }, [cursor, menu]);
  function pick(i: number) {
    menu?.choose(i);
    close();
  }
  function handleKey(key: string) {
    if (!menu) return false;
    hover(-1);
    if (key === "Escape" || key === "Tab") close();
    else if (key === "Enter" || key === " " || key === "Space") pick(cursor);
    else if (key === "ArrowDown")
      highlight(Math.min(menu.options.length - 1, cursor + 1));
    else if (key === "ArrowUp") highlight(Math.max(0, cursor - 1));
    else if (key === "Home") highlight(0);
    else if (key === "End") highlight(menu.options.length - 1);
    return true;
  }
  const overlay = menu && (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={close}
        accessible={false}
      />
      <View
        style={{
          position: "absolute",
          left: Math.max(6, Math.min(menu.left, width - menu.width - 6)),
          width: menu.width,
          top: up ? menu.top - listHeight - 5 : menu.top + menu.height + 5,
          height: listHeight,
          padding: 4,
          borderWidth: 1,
          borderColor: "#51605a",
          borderRadius: 10,
          backgroundColor: "#27302c",
          overflow: "hidden",
        }}
      >
        <ScrollView
          ref={scroll}
          onContentSizeChange={center}
          keyboardShouldPersistTaps="always"
          accessibilityRole="list"
          accessibilityLabel={menu.label + "选项"}
        >
          {menu.options.map((option, i) => (
            <Pressable
              key={option}
              onPress={() => pick(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: i === menu.selected }}
              onHoverIn={() => hover(i)}
              style={({ pressed }) => [
                s.spread,
                {
                  height: row,
                  borderRadius: 6,
                  paddingHorizontal: 10,
                  backgroundColor:
                    pressed || i === menu.selected
                      ? c.green
                      : i === (hovered < 0 ? cursor : hovered)
                        ? c.line
                        : "transparent",
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  s.body,
                  { flex: 1, color: i === menu.selected ? c.mint : c.text },
                ]}
              >
                {option}
              </Text>
              {i === menu.selected && <Glyph name="check" size={18} />}
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
  return { provider, overlay, handleKey };
}
