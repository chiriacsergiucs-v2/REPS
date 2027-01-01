import { DeleteBodyData } from '../../../src/features/body/DeleteBodyData.tsx';
import { DeleteProfile } from '../../../src/features/body/DeleteProfile.tsx';
import { DeleteFoodData } from '../../../src/features/food/DeleteFoodData.tsx';
import { AccountScreen } from '../../../src/features/identity/AccountScreen.tsx';
import { OnboardingSheet } from '../../../src/features/onboarding/OnboardingSheet.tsx';
import { DeleteRoutines } from '../../../src/features/strength/DeleteRoutines.tsx';

export default function AccountRoute() {
  return (
    <AccountScreen
      setupWizard={(onDone) => <OnboardingSheet onDone={onDone} />}
      afterWithdrawal={
        <>
          <DeleteFoodData />
          <DeleteBodyData />
          <DeleteProfile />
          <DeleteRoutines />
        </>
      }
    />
  );
}
