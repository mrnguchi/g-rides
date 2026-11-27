import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from './AppIcon';
import { colors } from '../theme';

export function NotificationButton({ onPress, unreadCount = 0 }: { onPress: () => void; unreadCount?: number }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} onPress={onPress} style={({pressed})=>[s.button,pressed&&s.pressed]}>
    <AppIcon name="notification" size={22} color={colors.primaryDark} />
    {unreadCount > 0 && <View style={s.dot} />}
  </Pressable>;
}
const s=StyleSheet.create({
  button:{width:46,height:46,borderRadius:23,backgroundColor:colors.white,alignItems:'center',justifyContent:'center'},
  dot:{position:'absolute',top:10,right:11,width:7,height:7,borderWidth:1,borderColor:colors.white,borderRadius:4,backgroundColor:colors.error},
  pressed:{opacity:0.7},
});
