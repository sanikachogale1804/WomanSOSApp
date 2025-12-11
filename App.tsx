import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  StatusBar,
  Alert,
  Vibration,
  PermissionsAndroid,
  Platform,
  Linking
} from 'react-native';
import Geolocation from 'react-native-geolocation-service';
import DeviceInfo from 'react-native-device-info';
import firestore from '@react-native-firebase/firestore';

const App = () => {
  const [status, setStatus] = useState('Ready');
  const [location, setLocation] = useState<any>(null);
  const [battery, setBattery] = useState(85);
  const [deviceId, setDeviceId] = useState('');
  const [isCharging, setIsCharging] = useState(false);

  // Automatically send data to Firestore on app start
  useEffect(() => {
    const initApp = async () => {
      try {
        // Device info
        const uniqueId = await DeviceInfo.getUniqueId();
        setDeviceId(uniqueId);

        const batteryLevel = await DeviceInfo.getBatteryLevel();
        setBattery(Math.round(batteryLevel * 100));

        let charging = false;
        if (Platform.OS === 'android') {
          charging = await DeviceInfo.isBatteryCharging();
          setIsCharging(charging);
        }

        // Request location permission
        if (Platform.OS === 'android') {
          const granted = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
          ]);

          if (granted['android.permission.ACCESS_FINE_LOCATION'] === 'granted') {
            Geolocation.getCurrentPosition(
              (pos) => {
                setLocation({
                  latitude: pos.coords.latitude,
                  longitude: pos.coords.longitude,
                  accuracy: pos.coords.accuracy,
                  timestamp: pos.timestamp,
                });
                sendDataToFirebase(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, uniqueId, batteryLevel, charging);
              },
              (err) => console.log('Location error:', err),
              { enableHighAccuracy: true, timeout: 15000 }
            );
          }
        }
      } catch (err) {
        console.log('Init error:', err);
      }
    };

    initApp();
  }, []);

  const sendDataToFirebase = async (lat: number, lng: number, accuracy: number, id: string, batteryLevel: number, charging: boolean) => {
    const data = {
      device_id: id,
      timestamp: new Date().toISOString(),
      battery_percentage: Math.round(batteryLevel * 100),
      is_charging: charging,
      location: { latitude: lat, longitude: lng, accuracy },
      device_model: DeviceInfo.getModel(),
      android_version: DeviceInfo.getSystemVersion(),
      app_version: await DeviceInfo.getVersion(),
      type: 'auto_capture'
    };

    try {
      await firestore().collection('sos_data').add(data);
      console.log('✅ Data sent to Firebase:', data);
      Vibration.vibrate([100, 100, 300]);
      setStatus('Data Sent!');
    } catch (err) {
      console.log('❌ Firebase error:', err);
      setStatus('Error Sending');
    }

    setTimeout(() => setStatus('Ready'), 5000);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#D32F2F" barStyle="light-content" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🚨 WOMAN SOS</Text>
        <Text style={styles.headerSubtitle}>Emergency Alert System</Text>
      </View>

      <View style={[styles.statusCard, { borderLeftColor:
        status === 'Ready' ? '#4CAF50' :
        status === 'Data Sent!' ? '#FF9800' :
        '#F44336'
      }]}>
        <View style={styles.statusRow}>
          <View style={[styles.statusDot, { backgroundColor:
            status === 'Ready' ? '#4CAF50' :
            status === 'Data Sent!' ? '#FF9800' :
            '#F44336'
          }]} />
          <Text style={styles.statusLabel}>Status:</Text>
          <Text style={[styles.statusValue, { color:
            status === 'Ready' ? '#4CAF50' :
            status === 'Data Sent!' ? '#FF9800' :
            '#F44336'
          }]}>{status}</Text>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>🔋 Battery Status</Text>
          <Text style={styles.infoSubtext}>{battery}% {isCharging ? '(Charging)' : ''}</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📍 Current Location</Text>
          <Text style={styles.locationText}>
            {location ? `Lat: ${location.latitude.toFixed(6)}\nLng: ${location.longitude.toFixed(6)}\nAccuracy: ${Math.round(location.accuracy)}m` : 'Getting location...'}
          </Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📱 Device Information</Text>
          <Text style={styles.deviceText}>Model: {DeviceInfo.getModel()}</Text>
          <Text style={styles.deviceText}>Android: {DeviceInfo.getSystemVersion()}</Text>
          <Text style={styles.infoSubtext}>ID: {deviceId}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  header: { backgroundColor: '#D32F2F', padding: 15, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  headerTitle: { fontSize: 26, fontWeight: 'bold', color: '#FFF', textAlign: 'center' },
  headerSubtitle: { fontSize: 14, color: '#FFCDD2', textAlign: 'center', marginTop: 2 },
  statusCard: { margin: 15, padding: 15, backgroundColor: '#1A1A1A', borderRadius: 12, borderLeftWidth: 6 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  statusDot: { width: 12, height: 12, borderRadius: 6, marginRight: 10 },
  statusLabel: { fontSize: 16, color: '#E0E0E0', fontWeight: '600', marginRight: 10 },
  statusValue: { fontSize: 16, fontWeight: 'bold' },
  content: { flex: 1, paddingHorizontal: 15 },
  infoCard: { backgroundColor: '#1A1A1A', padding: 15, borderRadius: 12, marginBottom: 15 },
  infoTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFF', marginBottom: 10 },
  infoSubtext: { fontSize: 12, color: '#757575' },
  locationText: { fontSize: 14, color: '#E0E0E0' },
  deviceText: { fontSize: 14, color: '#E0E0E0' },
});

export default App;
