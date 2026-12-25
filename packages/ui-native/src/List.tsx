import { Children, createContext, isValidElement, useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import { Surface } from './Surface.tsx';
import { useTheme } from './theme.tsx';

const InList = createContext(false);

/** True inside a List: a row draws no card of its own there. */
export function useInList(): boolean {
  return useContext(InList);
}

/** One card that holds rows with a hairline between them (the web's `list`). Empty children draw nothing.
 * `plain` is for a list inside a card: no second card, and the rows reach the card's edges. */
export function List({ children, plain = false }: { children: ReactNode; plain?: boolean }) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  if (rows.length === 0) return null;
  const drawn = rows.map((row, index) => (
    <View
      key={isValidElement(row) ? row.key : index}
      style={index === 0 ? null : { borderTopWidth: 1, borderTopColor: theme.colors.cardBorder }}
    >
      {row}
    </View>
  ));
  return (
    <InList.Provider value={true}>
      {plain ? <View style={{ marginHorizontal: -theme.spacing.space4 }}>{drawn}</View> : <Surface>{drawn}</Surface>}
    </InList.Provider>
  );
}
