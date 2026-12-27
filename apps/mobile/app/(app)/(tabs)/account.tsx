import { DeleteFoodData } from '../../../src/features/food/DeleteFoodData.tsx';
import { AccountScreen } from '../../../src/features/identity/AccountScreen.tsx';

export default function AccountRoute() {
  return <AccountScreen afterWithdrawal={<DeleteFoodData />} />;
}
