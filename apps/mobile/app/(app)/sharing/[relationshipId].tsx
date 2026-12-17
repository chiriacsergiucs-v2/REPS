import { useLocalSearchParams } from 'expo-router';
import { SharingScreen } from '../../../src/features/consent/SharingScreen.tsx';

export default function SharingRoute() {
  const { relationshipId } = useLocalSearchParams<{ relationshipId: string }>();
  return <SharingScreen relationshipId={relationshipId} />;
}
