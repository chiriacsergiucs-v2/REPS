import { Children, createContext, isValidElement, useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import { Surface } from './Surface.tsx';
import { useTheme } from './theme.tsx';

const InList = createContext(false);

/** True inside a List: a row draws no card of its own there. */
export function useInList(): boolean {
  return useContext(InList);
}

/** One card that holds rows with a hairline between them (the web's `list`). Empty children draw nothing. */
export function List({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  if (rows.length === 0) return null;
  return (
    <InList.Provider value={true}>
      <Surface>
        {rows.map((row, index) => (
          <View
            key={isValidElement(row) ? row.key : index}
            style={index === 0 ? null : { borderTopWidth: 1, borderTopColor: theme.colors.cardBorder }}
          >
            {row}
          </View>
        ))}
      </Surface>
    </InList.Provider>
  );
}
