import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRentals } from '../contexts/RentalContext';
import { RentalRefreshControl, RentalRefreshIndicator } from '../components/RentalRefreshControl';
import { RentalSyncStatus } from '../components/RentalSyncStatus';
import { OwnerPaymentsWallet } from '../components/OwnerPaymentsWallet';
import { BookingProfilePhoto } from '../components/BookingProfilePhoto';
import { CircleLoader } from '../components/CircleLoader';
import { BackButton } from '../components/BackButton';
import { colors, fonts, moneyText } from '../theme';
import type { Rental } from '../services/rentals';

const charges = (r: Rental) => r.pricing.rentalAmount + r.pricing.chauffeurAmount + r.pricing.deliveryAmount;

export function OwnerBookingPaymentsScreen({ onBack, onOpenBooking }: {
  onBack: () => void;
  onOpenBooking: (id: string) => void;
}) {
  const { ownerRequests, loading, error } = useRentals();
  const insets = useSafeAreaInsets();
  const { paid, collected, groups } = useMemo(() => {
    const paid = ownerRequests.filter(r => r.paymentState === 'paid').sort((a,b) => Date.parse(b.startsAt)-Date.parse(a.startsAt));
    const months = new Map<string,{label:string;items:Rental[]}>();
    for (const rental of paid) {
      const date = new Date(rental.startsAt);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      if (!months.has(key)) months.set(key,{label:date.toLocaleDateString('en-GB',{month:'long',year:'numeric'}),items:[]});
      months.get(key)!.items.push(rental);
    }
    return { paid, collected:paid.reduce((sum,r)=>sum+charges(r),0), groups:[...months.entries()] };
  },[ownerRequests]);
  return <SafeAreaView edges={['top','left','right']} style={s.screen}>
    <StatusBar style="dark" />
    <View style={s.header}><BackButton onPress={onBack} /><View style={s.headerCopy}><Text style={s.title}>G-wallet</Text><Text style={s.subtitle}>Your booking payments</Text></View><View style={s.headerIcon}><Ionicons name="wallet-outline" size={22} color={colors.orange} /></View></View>
    <ScrollView refreshControl={<RentalRefreshControl />} alwaysBounceVertical showsVerticalScrollIndicator={false} contentContainerStyle={[s.content,{paddingBottom:insets.bottom+28}]}>
      <RentalRefreshIndicator />
      <OwnerPaymentsWallet amount={collected} />
      <View style={s.sectionHeader}><View><Text style={s.sectionTitle}>Payments</Text><Text style={s.subtitle}>Grouped by rental month</Text></View><Text style={s.count}>{paid.length} paid</Text></View>
      <RentalSyncStatus />
      {!paid.length && (loading ? <View style={s.empty}><CircleLoader size={30} /></View> : !error && <View style={s.empty}><View style={s.emptyIcon}><Ionicons name="receipt-outline" size={30} color={colors.orange} /></View><Text style={s.sectionTitle}>No payments yet</Text><Text style={s.emptyCopy}>Paid bookings will appear here when customers complete payment.</Text></View>)}
      {groups.map(([key,group])=><View key={key} style={s.month}>
        <Text style={s.monthLabel}>{group.label}</Text>
        <View style={s.group}>
          {group.items.map((r,index)=><Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`View ${r.vehicle.title} booking, ${charges(r).toLocaleString()} XAF paid`} onPress={()=>onOpenBooking(r.id)} style={({pressed})=>[s.row,index>0&&s.rowDivider,pressed&&s.pressed]}>
            <BookingProfilePhoto uri={r.renterPhotoUrl} name={r.renterName} />
            <View style={s.rowCopy}><Text numberOfLines={1} style={s.name}>{r.vehicle.title}</Text><Text numberOfLines={1} style={s.renter}>{r.renterName}</Text><Text style={s.date}>{new Date(r.startsAt).toLocaleDateString('en-GB',{day:'numeric',month:'short'})} · Rental start</Text></View>
            <View style={s.amountCopy}><Text numberOfLines={1} adjustsFontSizeToFit style={s.value}>{charges(r).toLocaleString()} <Text style={s.currency}>XAF</Text></Text><Text style={s.paidLabel}>Paid</Text></View>
            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
          </Pressable>)}
        </View>
      </View>)}
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:colors.white},
  header:{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:20,paddingVertical:14},
  headerCopy:{flex:1},title:{fontFamily:fonts.bold,fontSize:22,color:colors.primaryDark},subtitle:{fontFamily:fonts.regular,fontSize:12,color:colors.textSecondary,marginTop:4},
  headerIcon:{width:44,height:44,borderRadius:22,backgroundColor:colors.backgroundLight,alignItems:'center',justifyContent:'center'},
  content:{paddingHorizontal:20,paddingTop:4},
  sectionHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginTop:28,marginBottom:22},
  sectionTitle:{fontFamily:fonts.semiBold,fontSize:18,color:colors.primaryDark},
  count:{fontFamily:fonts.medium,fontSize:11,color:colors.primaryBrandBlue,backgroundColor:colors.backgroundLight,paddingHorizontal:12,paddingVertical:7,borderRadius:14},
  month:{marginBottom:24},monthLabel:{fontFamily:fonts.medium,fontSize:13,color:colors.textSecondary,marginBottom:12},
  group:{borderRadius:20,backgroundColor:colors.backgroundLight,overflow:'hidden',paddingHorizontal:14},
  row:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:18,minHeight:100},rowDivider:{borderTopWidth:1,borderTopColor:colors.borderGray+'80'},
  rowCopy:{flex:1,minWidth:0},name:{fontFamily:fonts.semiBold,fontSize:12,color:colors.textPrimary,lineHeight:18},renter:{fontFamily:fonts.regular,fontSize:11,color:colors.textSecondary,marginTop:4},date:{fontFamily:fonts.regular,fontSize:10,color:colors.textSecondary,marginTop:4},
  amountCopy:{alignItems:'flex-end',maxWidth:'30%',gap:5},value:{...moneyText,fontSize:13,color:colors.primaryDark},currency:{fontSize:9,color:colors.textSecondary},paidLabel:{fontFamily:fonts.medium,fontSize:10,color:colors.orange},
  empty:{alignItems:'center',paddingVertical:36,paddingHorizontal:20,gap:14},emptyIcon:{width:76,height:76,borderRadius:38,backgroundColor:colors.backgroundLight,alignItems:'center',justifyContent:'center'},emptyCopy:{fontFamily:fonts.regular,fontSize:13,lineHeight:20,color:colors.textSecondary,textAlign:'center'},pressed:{opacity:0.65},
});
