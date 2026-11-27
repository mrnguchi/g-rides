import { RefreshControl, View, type RefreshControlProps } from 'react-native';
import { useRentals } from '../contexts/RentalContext';
import { CircleLoader } from './CircleLoader';
/** The native control detects the gesture; the custom loader renders inside the content. */
export function RentalRefreshControl(props: Partial<RefreshControlProps>) {
 const {refreshManually}=useRentals();
 return <RefreshControl {...props} refreshing={false} onRefresh={()=>void refreshManually()} tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent" />;
}
export function RentalRefreshIndicator(){
 const {manualRefreshing}=useRentals();
 if(!manualRefreshing)return null;
 return <View style={{height:56,alignItems:'center',justifyContent:'center'}}><CircleLoader size={28} strokeWidth={3} accessibilityLabel="Refreshing" /></View>;
}
