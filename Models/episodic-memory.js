// models/User.js
import mongoose from "mongoose";

const episodicSchema = new mongoose.Schema(
    {
        episodic: {
            type: String,
            required: true
        },
        user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',          // ← Important: name of the model (case-sensitive!)
    required: true
  }
    },
    {
        timestamps: true // auto createdAt + updatedAt
    }
);

const Episodic = mongoose.model("Episodic", episodicSchema);

export default Episodic;
