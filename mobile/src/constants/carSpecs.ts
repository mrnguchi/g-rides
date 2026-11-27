// Shared by car details and the owner listing form.
export const CAR_SPEC_CATALOG = [
  { id: 'transmission', label: 'Transmission', icon: require('../../assets/images/car spec icons/transmission.png') },
  { id: 'fuelType', label: 'Fuel type', icon: require('../../assets/images/car spec icons/fuel type.png') },
  { id: 'seats', label: 'Seats', icon: require('../../assets/images/car spec icons/seats.png') },
  { id: 'doors', label: 'Doors', icon: require('../../assets/images/car spec icons/doors.png') },
  { id: 'drivetrain', label: 'Drivetrain', icon: require('../../assets/images/car spec icons/drivetrain.png') },
  { id: 'airConditioning', label: 'Air conditioning', icon: require('../../assets/images/car spec icons/ac.png') },
  { id: 'camera360', label: '360° camera', icon: require('../../assets/images/car spec icons/360-camera.png') },
  { id: 'reverseCamera', label: 'Reverse camera', icon: require('../../assets/images/car spec icons/reverse camera.png') },
  { id: 'airbags', label: 'Airbags', icon: require('../../assets/images/car spec icons/air-bag.png') },
  { id: 'heatedSeats', label: 'Heated seats', icon: require('../../assets/images/car spec icons/seat-heat.png') },
  { id: 'sunroof', label: 'Sunroof', icon: require('../../assets/images/car spec icons/sun roof.png') },
  { id: 'pushStart', label: 'Push-button start', icon: require('../../assets/images/car spec icons/push start.png') },
  { id: 'audioSystem', label: 'Audio system', icon: require('../../assets/images/car spec icons/car-audio.png') },
  { id: 'childSeat', label: 'Child seat', icon: require('../../assets/images/car spec icons/Child seat.png') },
] as const;

export type CarSpecId = (typeof CAR_SPEC_CATALOG)[number]['id'];
