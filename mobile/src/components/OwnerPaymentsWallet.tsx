import { useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, moneyText } from '../theme';

/** Paid booking charges, excluding deposits; this is not a withdrawable balance. */
export function OwnerPaymentsWallet({ amount, onOpenPayments }: {
  amount: number;
  onOpenPayments?: () => void;
}) {
  const [visible, setVisible] = useState(true);
  return <View>
    <ImageBackground source={require('../../assets/images/grides-wallet.png')} resizeMode="stretch" style={s.wallet} accessible={false}>
      <View style={s.content}>
        <View>
          <Text maxFontSizeMultiplier={1.2} style={s.label}>Paid bookings · all time</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={s.amount}>
            {visible ? amount.toLocaleString('en-US') : '••••••'} <Text style={s.currency}>XAF</Text>
          </Text>
        </View>
        <View style={s.actions}>
          {onOpenPayments ? <Pressable accessibilityRole="button" onPress={onOpenPayments} hitSlop={5} style={({pressed})=>[s.payments,pressed&&s.pressed]}>
            <Ionicons name="receipt-outline" size={15} color={colors.white} />
            <Text maxFontSizeMultiplier={1.2} style={s.buttonLabel}>View payments</Text>
            <Ionicons name="arrow-forward" size={13} color={colors.white} />
          </Pressable> : <Text style={s.label}>Collected booking revenue</Text>}
          <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Hide paid booking amount' : 'Show paid booking amount'} onPress={()=>setVisible(current=>!current)} hitSlop={5} style={({pressed})=>[s.visibility,pressed&&s.pressed]}>
            <Ionicons name={visible ? 'eye-outline' : 'eye-off-outline'} size={18} color={colors.white} />
          </Pressable>
        </View>
      </View>
    </ImageBackground>
    <Text style={s.caption}>Booking revenue collected · excludes deposits</Text>
  </View>;
}

const s=StyleSheet.create({
  wallet:{width:'100%',aspectRatio:1.475},
  content:{position:'absolute',top:'45%',bottom:'14%',left:'9%',right:'9%',justifyContent:'space-between'},
  label:{fontFamily:fonts.regular,fontSize:10.5,lineHeight:14,color:'#D2DAE6'},
  amount:{...moneyText,fontSize:24,lineHeight:30,color:colors.white,marginTop:2},
  currency:{fontFamily:fonts.semiBold,fontSize:12,color:colors.orange},
  actions:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  payments:{minHeight:34,paddingHorizontal:11,borderRadius:18,backgroundColor:'rgba(255,255,255,0.10)',borderWidth:1,borderColor:'rgba(255,255,255,0.24)',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  visibility:{width:34,height:34,borderRadius:17,backgroundColor:'rgba(255,255,255,0.10)',alignItems:'center',justifyContent:'center'},
  buttonLabel:{fontFamily:fonts.semiBold,fontSize:10.5,color:colors.white},
  pressed:{opacity:0.7},
  caption:{fontFamily:fonts.regular,fontSize:10,color:colors.textSecondary,textAlign:'center',marginTop:5,lineHeight:17},
});
