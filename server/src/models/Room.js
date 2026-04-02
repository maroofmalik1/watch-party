import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    roomId: {
      type:     String,
      required: true,
      unique:   true,
      trim:     true,
    },
    videoId: {
      type:    String,
      default: 'dQw4w9WgXcQ',
    },
    isPlaying: {
      type:    Boolean,
      default: false,
    },
    currentTime: {
      type:    Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const Room = mongoose.model('Room', roomSchema);

export default Room;
