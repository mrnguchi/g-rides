import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts } from '../theme';

export function PickupTimePicker({ visible, value, onClose, onConfirm }: {
  visible: boolean; value: string; onClose: () => void; onConfirm: (time: string) => void;
}) {
  const [hour, setHour] = useState('9');
  const [minute, setMinute] = useState('00');
  const [period, setPeriod] = useState('AM');
  useEffect(() => {
    if (!visible) return;
    const match = value.match(/^(\d+):(\d+)\s*(AM|PM)$/);
    if (match) { setHour(match[1]); setMinute(match[2]); setPeriod(match[3]); }
  }, [visible, value]);
  const valid = /^\d{1,2}$/.test(hour) && +hour >= 1 && +hour <= 12 && /^\d{1,2}$/.test(minute) && +minute <= 59;
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={s.overlay}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close time picker" onPress={onClose} />
      <View accessibilityViewIsModal style={s.card}>
        <Text style={s.title}>Choose pickup time</Text>
        <Text style={s.hint}>Enter the hour and minutes.</Text>
        <View style={s.row}>
          <TextInput accessibilityLabel="Pickup hour, 1 to 12" value={hour} onChangeText={setHour} keyboardType="number-pad" maxLength={2} selectTextOnFocus style={s.input} />
          <Text style={s.title}>:</Text>
          <TextInput accessibilityLabel="Pickup minutes, 0 to 59" value={minute} onChangeText={setMinute} keyboardType="number-pad" maxLength={2} selectTextOnFocus style={s.input} />
          <View style={{gap:6}}>{['AM','PM'].map(item => <Pressable key={item} accessibilityRole="radio" accessibilityState={{checked:period===item}} onPress={()=>setPeriod(item)} style={[s.period,period===item&&s.selected]}><Text style={{color:period===item?colors.white:colors.textPrimary}}>{item}</Text></Pressable>)}</View>
        </View>
        {!valid && <Text accessibilityRole="alert" style={s.hint}>Use an hour from 1–12 and minutes from 00–59.</Text>}
        <Pressable accessibilityRole="button" disabled={!valid} onPress={()=>{onConfirm(`${+hour}:${minute.padStart(2,'0')} ${period}`);onClose();}} style={[s.confirm,!valid&&{opacity:0.4}]}><Text style={s.confirmText}>Set pickup time</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={s.cancel}><Text style={s.hint}>Cancel</Text></Pressable>
      </View>
    </View>
  </Modal>;
}
const s=StyleSheet.create({
  overlay:{flex:1,justifyContent:'center',padding:24,backgroundColor:'rgba(15,23,42,0.45)'},
  card:{backgroundColor:colors.white,borderRadius:24,padding:22},
  title:{fontFamily:fonts.semiBold,fontSize:20,color:colors.textPrimary},
  hint:{fontFamily:fonts.regular,fontSize:13,color:colors.textSecondary,marginTop:8},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12,marginVertical:22},
  input:{width:66,height:70,borderRadius:14,backgroundColor:colors.backgroundLight,textAlign:'center',fontSize:28,color:colors.textPrimary,fontFamily:fonts.medium},
  period:{paddingHorizontal:14,paddingVertical:10,borderRadius:10,backgroundColor:colors.backgroundLight},
  selected:{backgroundColor:colors.primaryBrandBlue},
  confirm:{minHeight:48,borderRadius:24,backgroundColor:colors.primaryBrandBlue,alignItems:'center',justifyContent:'center'},
  confirmText:{fontFamily:fonts.medium,color:colors.white,fontSize:14},
  cancel:{minHeight:44,alignItems:'center',justifyContent:'center'},
});
