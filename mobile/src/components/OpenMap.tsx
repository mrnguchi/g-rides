import { CircleLoader } from './CircleLoader';
import { grayscaleMapStyle } from '../constants/mapStyle.generated';
import { userPin, carPin } from '../constants/mapMarkerAssets.generated';
import React, {
  Children,
  forwardRef,
  isValidElement,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import type NativeMap from "react-native-maps";
import type {
  MapViewProps,
  Region,
  Camera,
  MapMarkerProps,
  MapCircleProps,
  MapPolylineProps,
} from "react-native-maps";
import { colors } from "../theme";
import * as Location from "expo-location";

export type { Region, MapStyleElement } from "react-native-maps";
export const PROVIDER_GOOGLE = undefined;
export const Marker = (_: MapMarkerProps) => null;
export const Circle = (_: MapCircleProps) => null;
export const Polyline = (_: MapPolylineProps) => null;
export const Callout = (_: {
  children?: React.ReactNode;
  tooltip?: boolean;
  onPress?: () => void;
}) => null;
type Point = { latitude: number; longitude: number };
const validPoint = (p: Point) =>
  p &&
  Number.isFinite(p.latitude) &&
  Number.isFinite(p.longitude) &&
  Math.abs(p.latitude) <= 90 &&
  Math.abs(p.longitude) <= 180;
const textOf = (node: React.ReactNode): string =>
  Children.toArray(node)
    .map((n) =>
      typeof n === "string" || typeof n === "number"
        ? String(n)
        : isValidElement<{ children?: React.ReactNode }>(n)
          ? textOf(n.props.children)
          : "",
    )
    .join(" ");

// Keep data out of executable HTML. All updates cross the bridge as JSON messages.
const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5.6.2/dist/maplibre-gl.css"><style>html,body,#map{margin:0;width:100%;height:100%;overflow:hidden;background:#EEF2F7}.pin{border:2px solid #355cdb;border-radius:20px;background:white;color:#0F172A;padding:7px 10px;font:600 12px sans-serif;box-shadow:0 2px 6px #0002;cursor:pointer}.image-marker{cursor:pointer;filter:drop-shadow(0 3px 5px #0003)}.image-marker img{width:42px;height:48px;object-fit:contain}.car-marker{background:white;border:2px solid #355cdb;border-radius:50%;width:38px;height:38px;padding:5px;display:flex;align-items:center;justify-content:center;position:relative}.car-marker:after{content:"";position:absolute;bottom:-8px;left:17px;width:10px;height:10px;background:white;border-right:2px solid #355cdb;border-bottom:2px solid #355cdb;transform:rotate(45deg)}.car-marker img{width:28px;height:25px;position:relative;z-index:1}.car-marker span{max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.maplibregl-ctrl-attrib{font-size:9px!important}</style></head><body><div id="map"></div><script>function send(d){window.ReactNativeWebView.postMessage(JSON.stringify(d))}window.onerror=function(){send({type:'error'})}</script><script src="https://unpkg.com/maplibre-gl@5.6.2/dist/maplibre-gl.js" onerror="send({type:'error'})"></script><script>
var map,ready=false,pins=[],data={},userMove=false;
function point(p){return [p.longitude,p.latitude]}
function region(){var b=map.getBounds(),c=map.getCenter();return {latitude:c.lat,longitude:c.lng,latitudeDelta:b.getNorth()-b.getSouth(),longitudeDelta:b.getEast()-b.getWest()}}
function camera(c){if(c.region){var r=c.region;map.fitBounds([[r.longitude-r.longitudeDelta/2,r.latitude-r.latitudeDelta/2],[r.longitude+r.longitudeDelta/2,r.latitude+r.latitudeDelta/2]],{duration:c.duration||0,padding:data.padding||0})}else if(c.points&&c.points.length){var b=new maplibregl.LngLatBounds();c.points.forEach(function(p){b.extend(point(p))});map.fitBounds(b,{padding:c.padding||35,maxZoom:17,duration:400})}else if(c.zoom){map.easeTo({zoom:c.zoom,duration:300})}}
function update(d){data=d;if(!ready)return;var credit=document.querySelector('.maplibregl-ctrl-bottom-right');if(credit)credit.style.bottom=((d.padding&&d.padding.bottom)||0)+'px';pins.forEach(function(p){p.remove()});pins=[];var features=[];(d.items||[]).forEach(function(i){if(i.kind==='pin'){var el=document.createElement('div');el.className='pin';if(i.icon){el.className='image-marker '+(i.icon==='car'?'car-marker':'user-marker');var img=document.createElement('img');img.src=i.icon==='car'?d.carPin:d.userPin;img.alt=i.icon==='car'?'Car pickup location':'Your location';el.appendChild(img);if(false){var caption=document.createElement('span');caption.textContent=i.label;el.appendChild(caption)}}else{el.textContent=i.label||'●';}el.style.borderColor=i.color||'#355cdb';var m=new maplibregl.Marker({element:el,draggable:!!i.draggable}).setLngLat(point(i.point)).addTo(map);el.addEventListener('click',function(e){e.stopPropagation();send({type:'marker',id:i.id})});m.on('dragend',function(){var p=m.getLngLat();send({type:'drag',id:i.id,point:{latitude:p.lat,longitude:p.lng}})});pins.push(m)}else{var coords=i.points;if(i.kind==='circle'){coords=[];for(var n=0;n<=64;n++){var a=n*Math.PI/32;coords.push({latitude:i.point.latitude+Math.cos(a)*i.radius/111320,longitude:i.point.longitude+Math.sin(a)*i.radius/(111320*Math.cos(i.point.latitude*Math.PI/180))})}}if(coords&&coords.length>1)features.push({type:'Feature',properties:{color:i.color||'#355cdb',width:i.width||2},geometry:{type:'LineString',coordinates:coords.map(point)}})}});map.getSource('lines').setData({type:'FeatureCollection',features:features});['dragPan','scrollZoom','touchZoomRotate','doubleClickZoom'].forEach(function(k){if(d.interactive===false)map[k].disable();else map[k].enable()});map.touchZoomRotate.disableRotation()}
function receive(e){try{var m=JSON.parse(e.data);if(m.type==='update')update(m.data);else if(m.type==='camera'&&ready)camera(m)}catch(e){}}
window.addEventListener('message',receive);document.addEventListener('message',receive);
try{map=new maplibregl.Map({container:'map',style:${JSON.stringify(grayscaleMapStyle)},center:[9.7,4.05],zoom:12,attributionControl:true,dragRotate:false});map.on('load',function(){map.getStyle().layers.forEach(function(l){if(l.id==='poi_r1')map.setLayerZoomRange(l.id,12,24);if(l.id==='poi_r7')map.setLayerZoomRange(l.id,14,24)});map.addSource('lines',{type:'geojson',data:{type:'FeatureCollection',features:[]}});map.addLayer({id:'lines',type:'line',source:'lines',paint:{'line-color':['get','color'],'line-width':['get','width']}});ready=true;send({type:'ready'});update(data)});map.on('dragstart',function(){userMove=true;send({type:'pan'})});map.on('moveend',function(){send({type:'region',region:region(),zoom:map.getZoom(),gesture:userMove});userMove=false});map.on('click',function(e){send({type:'press',point:{latitude:e.lngLat.lat,longitude:e.lngLat.lng}})});map.on('error',function(){send({type:'error'})})}catch(e){send({type:'error'})}
</script></body></html>`;

/** Shared billing-free renderer for Discover, pickup selection and rental route maps. */
type OpenMap = NativeMap;
const OpenMap = forwardRef<NativeMap, MapViewProps>(
  function OpenMap(props, ref) {
    const web = useRef<WebView<object>>(null);
    const latest = useRef(props);
    latest.current = props;
    const [ready, setReady] = useState(false),
      [failed, setFailed] = useState(false),
      [attempt, setAttempt] = useState(0);
    const [userPoint, setUserPoint] = useState<Point>();
    useEffect(() => {
      let active = true;
      if (props.showsUserLocation)
        void (async () => {
          const permission = await Location.getForegroundPermissionsAsync();
          if (!permission.granted) return;
          const position =
            (await Location.getLastKnownPositionAsync({ maxAge: 60000 })) ??
            (await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            }));
          if (active) setUserPoint(position.coords);
        })().catch(() => {});
      return () => {
        active = false;
      };
    }, [props.showsUserLocation]);
    const cameraState = useRef<Camera>({
      center: props.initialRegion ?? { latitude: 4.05, longitude: 9.7 },
      zoom: 12,
      pitch: 0,
      heading: 0,
      altitude: 0,
    });
    const source = useMemo(
      () => ({ html, baseUrl: "https://tiles.openfreemap.org/" }),
      [],
    );
    const items: Record<string, unknown>[] = [];
    const callbacks: Record<
      string,
      { press?: () => void; drag?: (p: Point) => void }
    > = {};
    const collect = (nodes: React.ReactNode) =>
      Children.forEach(nodes, (node) => {
        if (!isValidElement<Record<string, any>>(node)) return;
        const p = node.props;
        const point = p.coordinate ?? p.vehicle?.coordinate;
        if (validPoint(point)) {
          const id = String(items.length);
          const label = p.vehicle
            ? `${Math.round(p.vehicle.pricePerDayXaf / 1000)}k`
            : textOf(p.children).trim().slice(0, 50) || p.title || "●";
          items.push({
            id,
            kind: "pin",
            point,
            label: p.vehicle && !p.onPress ? [p.vehicle.brand,p.vehicle.model].join(' ') : label,
            icon: p.identifier?.startsWith('car-') || (p.vehicle && !p.onPress) ? 'car' : !p.vehicle && p.coordinate && !p.title && !p.onPress && !label.match(/\d/) ? 'user' : undefined,
            color: p.pinColor,
            draggable: p.draggable,
          });
          callbacks[id] = {
            press: () =>
              p.vehicle
                ? p.onPress?.(p.vehicle)
                : p.onPress?.({ nativeEvent: { coordinate: point } }),
            drag: (coordinate) =>
              p.onDragEnd?.({ nativeEvent: { coordinate } }),
          };
        } else if (p.center && p.radius)
          items.push({
            kind: "circle",
            point: p.center,
            radius: p.radius,
            color: p.strokeColor,
          });
        else if (p.coordinates)
          items.push({
            kind: "line",
            points: p.coordinates,
            color: p.strokeColor,
            width: p.strokeWidth,
          });
        else collect(p.children);
      });
    collect(props.children);
    if (userPoint)
      items.push({
        id: "my-location",
        kind: "pin",
        point: userPoint,
        label: "Your location",
        icon: "user",
        color: colors.primaryBrandBlue,
      });
    const handlers = useRef(callbacks);
    handlers.current = callbacks;
    const payload = JSON.stringify({
      items,
      userPin, carPin,
      padding: props.mapPadding,
      interactive: props.scrollEnabled !== false,
    });
    const post = (data: unknown) =>
      web.current?.postMessage(JSON.stringify(data));
    useImperativeHandle(
      ref,
      () =>
        ({
          animateToRegion: (region: Region, duration = 0) =>
            post({ type: "camera", region, duration }),
          fitToCoordinates: (
            points: Point[],
            options?: { edgePadding?: unknown },
          ) => post({ type: "camera", points, padding: options?.edgePadding }),
          getCamera: async () => cameraState.current,
          animateCamera: (c: Partial<Camera>) => post({ type: "camera", ...c }),
        }) as NativeMap,
      [],
    );
    useEffect(() => {
      if (ready) post({ type: "update", data: JSON.parse(payload) });
    }, [ready, payload]);
    useEffect(() => {
      if (ready && props.region) post({ type: "camera", region: props.region });
    }, [ready, props.region]);
    useEffect(() => {
      if (ready) return;
      const t = setTimeout(() => setFailed(true), 20000);
      return () => clearTimeout(t);
    }, [ready, attempt]);
    return (
      <View style={[StyleSheet.absoluteFill, props.style]}>
        <WebView<object>
          ref={web}
          key={attempt}
          source={source}
          style={{ flex: 1, backgroundColor: colors.surfaceGray }}
          scrollEnabled={false}
          bounces={false}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          javaScriptEnabled
          onShouldStartLoadWithRequest={(r) => {
            if (
              r.url === "about:blank" ||
              r.url === "https://tiles.openfreemap.org/"
            )
              return true;
            if (
              /^https:\/\/(www\.)?(openstreetmap\.org|openmaptiles\.org|openfreemap\.org)\//.test(
                r.url,
              )
            )
              void Linking.openURL(r.url);
            return false;
          }}
          onError={() => setFailed(true)}
          onContentProcessDidTerminate={() => {
            setReady(false);
            setAttempt((n) => n + 1);
          }}
          onMessage={(event) => {
            try {
              const m = JSON.parse(event.nativeEvent.data);
              if (m.type === "ready") {
                setReady(true);
                setFailed(false);
                post({ type: "update", data: JSON.parse(payload) });
                post({
                  type: "camera",
                  region: latest.current.region ?? latest.current.initialRegion,
                });
                latest.current.onMapReady?.({} as never);
              } else if (m.type === "error") setFailed(true);
              else if (m.type === "marker") handlers.current[m.id]?.press?.();
              else if (m.type === "drag" && validPoint(m.point))
                handlers.current[m.id]?.drag?.(m.point);
              else if (m.type === "pan")
                latest.current.onPanDrag?.({} as never);
              else if (m.type === "press" && validPoint(m.point))
                latest.current.onPress?.({
                  nativeEvent: { coordinate: m.point },
                } as never);
              else if (m.type === "region" && validPoint(m.region)) {
                cameraState.current = {
                  ...cameraState.current,
                  center: m.region,
                  zoom: m.zoom,
                };
                latest.current.onRegionChangeComplete?.(m.region, {
                  isGesture: m.gesture,
                });
              }
            } catch {}
          }}
        />
        {!ready && !failed && (
          <View pointerEvents="none" style={s.overlay}>
            <CircleLoader size={32} accessibilityLabel="Loading map" />
          </View>
        )}
        {failed && (
          <View style={s.overlay}>
            <Text style={s.message}>
              Map unavailable. Check your connection.
            </Text>
            <Pressable
              onPress={() => {
                setFailed(false);
                setReady(false);
                setAttempt((n) => n + 1);
              }}
            >
              <Text style={s.retry}>Retry map</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  },
);
export default OpenMap;
const s = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.backgroundLight,
    gap: 12,
  },
  message: { fontSize: 13, color: colors.textSecondary },
  retry: { padding: 12, color: colors.primaryBrandBlue },
});
