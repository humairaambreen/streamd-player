// The real levels of this scene, 20 a second, as streamd measured them while dubbing it.
const DATA = {
  voices: [
    0.05, 0.038, 0.032, 0.023, 0.015, 0.019, 0.016, 0.013, 0.015, 0.015, 0.011, 0.011, 0.012, 0.014, 0.011, 0.01, 0.011,
    0.008, 0.013, 0.009, 0.01, 0.01, 0.009, 0.013, 0.011, 0.007, 0.01, 0.008, 0.007, 0.006, 0.005, 0.005, 0.004, 0.005,
    0.005, 0.006, 0.005, 0.007, 0.011, 0.073, 0.075, 0.235, 0.1, 0.109, 0.195, 0.617, 0.49, 0.485, 0.417, 0.251, 0.654,
    0.678, 0.602, 0.65, 0.555, 0.505, 0.252, 0.047, 0.023, 0.02, 0.015, 0.015, 0.018, 0.016, 0.008, 0.102, 0.075, 0.21,
    0.537, 0.912, 0.703, 0.709, 0.74, 0.669, 0.534, 0.374, 0.449, 0.637, 0.823, 0.545, 0.187, 0.124, 0.091, 0.048,
    0.176, 0.25, 0.273, 0.282, 0.791, 0.369, 0.174, 0.429, 0.465, 0.439, 0.827, 1.0, 0.84, 0.787, 0.255, 0.242, 0.188,
    0.138, 0.09, 0.072, 0.07, 0.068, 0.06, 0.055, 0.05, 0.041, 0.017, 0.013, 0.011, 0.014, 0.012, 0.01, 0.011, 0.09,
    0.248, 0.188, 0.097, 0.422, 0.419, 0.572, 0.746, 0.861, 0.893, 0.809, 0.988, 0.643, 0.898, 0.985, 1.0, 0.824, 0.443,
    0.313, 0.33, 0.378, 0.285, 0.282, 0.19, 0.16, 0.127, 0.137, 0.107, 0.061, 0.046, 0.039, 0.033, 0.022, 0.02, 0.016,
    0.011, 0.009, 0.013, 0.01, 0.01, 0.023, 0.091, 0.267, 0.609, 0.98, 0.986, 0.893, 0.686, 0.682, 0.968, 0.485, 0.826,
    1.0, 0.987, 1.0, 0.7, 0.74, 0.741, 1.0, 0.865, 0.977, 1.0, 1.0, 0.665, 0.587, 0.347, 0.246, 0.164, 0.12, 0.073,
    0.051, 0.04, 0.027, 0.02, 0.017, 0.016, 0.015, 0.013, 0.01, 0.01, 0.01, 0.009, 0.009, 0.015, 0.172, 0.64, 0.594,
    0.387, 0.523, 0.393, 0.326, 0.372, 0.408, 0.37, 0.341, 0.483, 0.432, 0.292, 0.237, 0.469, 0.211, 0.308, 0.504,
    0.497, 0.219, 0.604, 0.32, 0.268, 0.465, 0.446, 0.168, 0.079, 0.128, 0.407, 0.532, 0.256, 0.051, 0.561, 0.756,
    0.616, 0.261, 0.298, 0.66, 0.588, 0.26, 0.479, 0.491, 0.471, 0.308, 0.593, 0.517, 0.389, 0.384, 0.665, 0.49, 0.182,
    0.279, 0.467, 0.44, 0.313, 0.209, 0.192, 0.097, 0.042, 0.016, 0.015, 0.009, 0.006, 0.006, 0.008, 0.006, 0.007,
    0.006, 0.008, 0.007, 0.007, 0.007, 0.005, 0.006, 0.005, 0.004, 0.007, 0.009, 0.008, 0.007, 0.007, 0.008, 0.005,
    0.004, 0.005, 0.006, 0.008, 0.005, 0.004, 0.006, 0.005, 0.004, 0.004, 0.005, 0.006, 0.005, 0.006, 0.006, 0.006,
    0.008, 0.007, 0.012, 0.012, 0.006, 0.005, 0.004, 0.004, 0.004, 0.004, 0.007, 0.009, 0.018, 0.026, 0.031, 0.034,
    0.032, 0.012, 0.01, 0.007, 0.009, 0.006, 0.007, 0.017, 0.03, 0.095, 0.097, 0.072, 0.07, 0.034, 0.045, 0.011, 0.017,
    0.01, 0.01, 0.008, 0.007, 0.006, 0.006, 0.005, 0.005, 0.005, 0.004, 0.004, 0.004, 0.004, 0.005, 0.004, 0.006, 0.006,
    0.005, 0.007, 0.005, 0.006, 0.006, 0.005, 0.005, 0.005, 0.004, 0.003, 0.003, 0.003, 0.005, 0.004, 0.003, 0.004,
    0.003, 0.004, 0.005, 0.004, 0.005, 0.005, 0.006, 0.005, 0.006, 0.005, 0.004, 0.005, 0.005, 0.005, 0.004, 0.005,
    0.004, 0.005, 0.009, 0.006, 0.005, 0.007, 0.005, 0.006, 0.005, 0.005, 0.006, 0.005, 0.005, 0.005, 0.007, 0.103,
    0.356, 0.476, 0.356, 0.175, 0.343, 0.423, 0.386, 0.381, 0.502, 0.327, 0.333, 0.354, 0.257, 0.097, 0.04, 0.018,
    0.015, 0.01, 0.006, 0.007, 0.006, 0.007, 0.01, 0.023, 0.067, 0.277, 0.358, 0.202, 0.252, 0.284, 0.336, 0.244, 0.191,
    0.404, 0.496, 0.278, 0.183, 0.14, 0.111, 0.042, 0.018, 0.007, 0.009, 0.008, 0.009, 0.01, 0.006, 0.007, 0.006, 0.009,
    0.01, 0.006, 0.006, 0.006, 0.006, 0.014, 0.031, 0.028, 0.015, 0.03, 0.022, 0.018, 0.368, 0.372, 0.405, 0.3, 0.181,
    0.034, 0.308, 0.693, 0.538, 0.173, 0.041, 0.36, 0.258, 0.19, 0.114, 0.032, 0.012, 0.009, 0.007, 0.005, 0.006, 0.005,
    0.005, 0.009, 0.028, 0.409, 0.487, 0.667, 0.466, 0.124, 0.537, 0.511, 0.376, 0.551, 0.513, 0.342, 0.424, 0.359,
    0.369, 0.332, 0.48, 0.523, 0.336, 0.243, 0.557, 0.653, 0.651, 0.393, 0.368, 0.343, 0.213, 0.497, 0.743, 0.679,
    0.576, 0.317, 0.054, 0.029, 0.192, 0.125, 0.032, 0.009, 0.008, 0.009, 0.009, 0.008, 0.005, 0.005, 0.005, 0.007,
    0.01, 0.007, 0.009, 0.009, 0.008, 0.044, 0.041, 0.025, 0.027, 0.029, 0.067, 0.072, 0.081, 0.049, 0.113, 0.07, 0.06,
    0.044, 0.043, 0.049, 0.039, 0.017, 0.008, 0.006, 0.005, 0.004, 0.005, 0.012, 0.005, 0.005, 0.012, 0.246, 0.565,
    0.465, 0.562, 0.339, 0.317, 0.372, 0.343, 0.48, 0.397, 0.32, 0.539, 0.347, 0.24, 0.18, 0.067, 0.009, 0.007, 0.006,
    0.006, 0.005, 0.01, 0.017, 0.013, 0.022, 0.021, 0.021, 0.016, 0.02, 0.026, 0.016, 0.012, 0.025, 0.012, 0.017, 0.01,
    0.01, 0.016,
  ],
  music: [
    0.841, 0.943, 0.933, 1.0, 0.914, 0.926, 0.821, 0.741, 0.721, 0.799, 0.701, 0.786, 0.726, 0.628, 0.62, 0.746, 0.776,
    0.705, 0.606, 0.641, 0.712, 0.818, 0.993, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.897, 0.807, 0.716, 0.627, 0.495, 0.68,
    0.583, 0.574, 0.666, 0.597, 0.714, 0.59, 0.555, 0.46, 0.348, 0.478, 0.447, 0.47, 0.401, 0.357, 0.445, 0.396, 0.396,
    0.42, 0.391, 0.451, 0.291, 0.359, 0.321, 0.382, 0.382, 0.404, 0.406, 0.369, 0.356, 0.403, 0.395, 0.353, 0.325,
    0.318, 0.408, 0.513, 0.367, 0.461, 0.417, 0.305, 0.352, 0.313, 0.354, 0.337, 0.376, 0.415, 0.338, 0.382, 0.382,
    0.363, 0.413, 0.369, 0.326, 0.385, 0.321, 0.398, 0.373, 0.367, 0.316, 0.278, 0.298, 0.314, 0.313, 0.3, 0.304, 0.467,
    0.414, 0.401, 0.324, 0.361, 0.381, 0.42, 0.427, 0.391, 0.339, 0.665, 0.663, 0.579, 0.395, 0.43, 0.681, 0.596, 0.548,
    0.599, 0.584, 0.711, 0.511, 0.443, 0.369, 0.343, 0.526, 0.515, 0.503, 0.449, 0.397, 0.485, 0.448, 0.405, 0.46, 0.38,
    0.431, 0.444, 0.474, 0.422, 0.397, 0.492, 0.484, 0.442, 0.435, 0.417, 0.441, 0.482, 0.433, 0.383, 0.423, 0.599,
    0.715, 0.585, 0.665, 0.611, 0.567, 0.637, 0.629, 0.606, 0.595, 0.573, 0.567, 0.498, 0.479, 0.486, 0.595, 0.605,
    0.665, 0.704, 0.588, 0.626, 0.667, 0.634, 0.756, 0.74, 0.76, 0.754, 0.705, 0.738, 0.693, 0.766, 0.781, 0.792, 0.809,
    0.782, 0.767, 0.825, 0.768, 0.873, 0.836, 0.795, 0.971, 0.805, 0.75, 0.681, 0.705, 0.944, 0.774, 0.648, 0.54, 0.713,
    0.683, 0.71, 0.586, 0.544, 0.64, 0.475, 0.413, 0.439, 0.424, 0.577, 0.434, 0.362, 0.4, 0.437, 0.424, 0.432, 0.377,
    0.322, 0.366, 0.427, 0.379, 0.331, 0.317, 0.362, 0.353, 0.342, 0.353, 0.359, 0.363, 0.344, 0.326, 0.307, 0.322,
    0.324, 0.331, 0.363, 0.377, 0.301, 0.31, 0.288, 0.308, 0.265, 0.239, 0.245, 0.255, 0.246, 0.248, 0.236, 0.24, 0.288,
    0.28, 0.268, 0.248, 0.256, 0.224, 0.205, 0.226, 0.246, 0.276, 0.256, 0.245, 0.216, 0.241, 0.277, 0.297, 0.668,
    0.728, 0.602, 0.574, 0.46, 0.581, 0.695, 0.629, 0.477, 0.349, 0.422, 0.699, 0.448, 0.55, 0.326, 0.409, 0.492, 0.437,
    0.299, 0.351, 0.369, 0.478, 0.494, 0.386, 0.361, 0.344, 0.428, 0.455, 0.413, 0.275, 0.348, 0.407, 0.421, 0.317,
    0.308, 0.359, 0.376, 0.327, 0.276, 0.373, 0.348, 0.334, 0.385, 0.319, 0.344, 0.392, 0.345, 0.477, 0.348, 0.332,
    0.389, 0.371, 0.34, 0.242, 0.261, 0.244, 0.249, 0.234, 0.222, 0.217, 0.244, 0.194, 0.231, 0.233, 0.238, 0.251,
    0.209, 0.216, 0.227, 0.207, 0.218, 0.183, 0.221, 0.202, 0.244, 0.232, 0.239, 0.227, 0.238, 0.264, 0.256, 0.326,
    0.722, 0.652, 0.538, 0.428, 0.37, 0.514, 0.525, 0.454, 0.3, 0.289, 0.462, 0.46, 0.411, 0.294, 0.264, 0.34, 0.398,
    0.371, 0.276, 0.249, 0.234, 0.342, 0.303, 0.196, 0.224, 0.202, 0.247, 0.228, 0.163, 0.162, 0.179, 0.283, 0.234,
    0.228, 0.172, 0.197, 0.237, 0.143, 0.228, 0.19, 0.199, 0.209, 0.184, 0.209, 0.2, 0.16, 0.22, 0.172, 0.197, 0.188,
    0.164, 0.174, 0.211, 0.188, 0.171, 0.188, 0.154, 0.193, 0.172, 0.154, 0.146, 0.162, 0.163, 0.181, 0.173, 0.147,
    0.134, 0.15, 0.159, 0.152, 0.157, 0.164, 0.148, 0.205, 0.183, 0.184, 0.178, 0.167, 0.191, 0.156, 0.13, 0.181, 0.35,
    0.328, 0.295, 0.277, 0.247, 0.331, 0.317, 0.259, 0.228, 0.197, 0.313, 0.325, 0.274, 0.206, 0.196, 0.252, 0.294,
    0.268, 0.196, 0.185, 0.265, 0.267, 0.244, 0.235, 0.216, 0.201, 0.192, 0.178, 0.166, 0.199, 0.19, 0.204, 0.22, 0.182,
    0.195, 0.19, 0.194, 0.21, 0.176, 0.173, 0.209, 0.224, 0.238, 0.209, 0.223, 0.199, 0.192, 0.182, 0.175, 0.169, 0.155,
    0.148, 0.213, 0.219, 0.215, 0.207, 0.174, 0.191, 0.171, 0.169, 0.181, 0.137, 0.171, 0.169, 0.159, 0.177, 0.173,
    0.159, 0.181, 0.144, 0.133, 0.136, 0.155, 0.171, 0.156, 0.152, 0.148, 0.142, 0.2, 0.146, 0.149, 0.222, 0.296, 0.218,
    0.239, 0.187, 0.197, 0.368, 0.325, 0.257, 0.206, 0.204, 0.297, 0.284, 0.193, 0.193, 0.186, 0.264, 0.255, 0.175,
    0.194, 0.203, 0.296, 0.302, 0.258, 0.255, 0.225, 0.248, 0.238, 0.198, 0.196, 0.178, 0.185, 0.211, 0.216, 0.186,
    0.198, 0.174, 0.168, 0.152, 0.166, 0.156, 0.225, 0.203, 0.221, 0.186, 0.184, 0.163, 0.173, 0.166, 0.186, 0.153,
    0.146, 0.171, 0.163, 0.154, 0.18, 0.147, 0.182, 0.151, 0.189, 0.137, 0.204, 0.177, 0.202, 0.172, 0.175, 0.167,
    0.167, 0.201, 0.142, 0.184, 0.161, 0.178, 0.132, 0.161, 0.137, 0.174, 0.146, 0.153, 0.112, 0.134, 0.259, 0.402,
    0.303, 0.257, 0.239, 0.293, 0.488, 0.393,
  ],
  hindi: [
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.044, 0.266,
    0.63, 0.727, 0.751, 0.789, 0.587, 0.629, 0.75, 0.765, 0.987, 0.807, 0.901, 0.965, 0.508, 0.867, 0.86, 0.73, 0.44,
    0.72, 0.733, 0.633, 0.416, 0.187, 0.017, 0.0, 0.0, 0.002, 0.004, 0.005, 0.235, 0.554, 0.706, 0.779, 0.828, 0.795,
    0.229, 0.455, 0.559, 0.767, 0.226, 0.044, 0.468, 0.731, 0.166, 0.624, 0.967, 0.776, 0.441, 0.98, 1.0, 0.891, 0.628,
    0.683, 0.384, 0.105, 0.013, 0.001, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.002,
    0.373, 0.407, 0.108, 0.176, 0.692, 0.849, 1.0, 0.985, 1.0, 0.695, 0.109, 0.008, 0.55, 0.995, 0.971, 0.314, 0.15,
    0.425, 0.935, 0.699, 0.764, 0.5, 0.148, 0.022, 0.027, 0.006, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.001, 0.119, 0.435, 0.251, 0.182, 0.058, 0.333, 0.626, 0.684, 0.307, 0.479, 0.797, 0.901, 1.0, 0.614,
    0.313, 0.296, 0.487, 0.288, 0.423, 0.89, 1.0, 0.785, 0.239, 0.024, 0.009, 0.004, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.01, 0.368, 0.78, 0.729, 0.71, 0.679, 0.544, 0.725, 0.82, 0.557,
    0.445, 0.591, 0.189, 1.0, 0.725, 0.217, 0.56, 0.576, 0.641, 0.557, 0.652, 0.413, 0.757, 0.302, 0.626, 0.681, 0.5,
    0.732, 0.232, 0.309, 0.823, 0.887, 0.151, 0.168, 0.432, 0.21, 0.452, 0.6, 0.437, 0.22, 0.59, 1.0, 0.593, 0.675,
    0.885, 0.464, 0.698, 0.622, 0.378, 0.279, 0.094, 0.021, 0.008, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.001, 0.182, 0.366,
    0.292, 0.53, 0.606, 0.621, 0.618, 0.457, 0.092, 0.02, 0.014, 0.008, 0.208, 0.304, 0.339, 0.791, 0.543, 0.431, 0.435,
    0.387, 0.182, 0.039, 0.016, 0.005, 0.005, 0.004, 0.003, 0.003, 0.004, 0.294, 0.564, 0.428, 0.43, 0.284, 0.28, 0.509,
    0.449, 0.132, 0.18, 0.046, 0.01, 0.006, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.151, 0.302, 0.212, 0.182, 0.566, 0.592, 0.167, 0.113, 0.289, 0.366, 0.314, 0.156, 0.237,
    0.108, 0.054, 0.111, 0.177, 0.147, 0.011, 0.01, 0.005, 0.008, 0.007, 0.639, 0.764, 0.247, 0.241, 0.417, 0.337,
    0.377, 0.426, 0.242, 0.187, 0.297, 0.084, 0.26, 0.227, 0.302, 0.279, 0.227, 0.277, 0.203, 0.103, 0.366, 0.165,
    0.548, 0.621, 0.359, 0.42, 0.322, 0.228, 0.306, 0.174, 0.109, 0.062, 0.04, 0.063, 0.054, 0.065, 0.044, 0.014, 0.003,
    0.001, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.063, 0.113, 0.56, 0.654, 0.331,
    0.377, 0.797, 0.305, 0.259, 0.906, 0.428, 0.101, 0.394, 0.386, 0.18, 0.614, 0.408, 0.192, 0.352, 0.504, 0.667,
    0.662, 0.518, 0.052, 0.01, 0.007, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
  ],
  lines: [
    { who: 0, start: 2.11, end: 5.23, hi: "यह आ रहा है! दो मिनट बचे हैं।", en: "Okay, they're coming. Two minutes left!" },
    { who: 0, start: 5.79, end: 7.15, hi: "इसे और तेज़ करो।", en: "Speed it up, Thom!" },
    { who: 0, start: 7.81, end: 9.35, hi: "हम कामयाब होंगे!", en: "Vivacissimo!" },
    {
      who: 1,
      start: 9.99,
      end: 13.17,
      hi: "क्यों नहीं मान लेता कि मेरी रोबोटिक हाथ से तू डर रहा है?",
      en: "Why don't you just admit that you're freaked out by my robot hand?",
    },
    { who: 2, start: 19.85, end: 22.07, hi: "सुनो, सेलिया, मैं छोटा था।", en: "Listen Celia, I was young..." },
    { who: 2, start: 22.95, end: 26.23, hi: "", en: "" },
    { who: 1, start: 28.01, end: 29.07, hi: "वो ऐसा क्यों करती है?", en: "Why does he do this?" },
  ],
};

(() => {
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    lerp = (a, b, k) => a + (b - a) * k;
  const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
    out = (x) => 1 - (1 - x) ** 3,
    lin = (x) => x;
  const seg = (p, a, b) => clamp((p - a) / (b - a)),
    win = (p, a, b, f = 0.22) => Math.min(seg(p, a, a + f), 1 - seg(p, b - f, b));
  const film = $("#film"),
    scrub = $("#scrub"),
    play = $("#play"),
    hindi = $("#hindi"),
    root = document.documentElement;
  footage.sound(hindi, "media/scene-hindi.m4a").catch(() => {});
  footage.load(scrub, "media/scene-scrub").then(() => footage.load(play, "media/scene"));
  const TONE = ["#9a6b3d", "#46708f", "#64784f"]; // his amber light, her blue jacket, the trees by the canal
  const A = 9.99,
    B = 13.17,
    AR = 1280 / 532;

  /* ---------- Hearing it: both tracks run together and switching only changes which one is muted ---------- */
  let lang = null;
  const btns = $$(".btn"),
    subsOff = () =>
      btns.forEach((b) => {
        const on = b.dataset.lang === lang;
        b.setAttribute("aria-pressed", on);
        b.textContent = on ? "Pause" : b.dataset.lang === "en" ? "Play in English" : "Play in Hindi";
      });
  function stop() {
    if (!lang) return;
    lang = null;
    play.pause();
    hindi.pause();
    subsOff();
  }
  function start(l) {
    if (lang === l) return stop();
    const fresh = !lang;
    lang = l;
    play.muted = l === "hi";
    hindi.muted = l === "en";
    if (fresh) {
      if (!film.classList.contains("playing")) play.currentTime = filmTime(pos);
      else if (play.ended || play.currentTime > 29.8) play.currentTime = 0;
      film.classList.add("playing");
      hindi.currentTime = play.currentTime;
      const go = (m) =>
        m.play().catch((e) => {
          if (e.name !== "AbortError") stop();
        });
      go(play);
      go(hindi);
      // The click lets the sound play. It is then held until the picture really moves.
      const from = play.currentTime,
        turn = (held = {});
      hindi.pause();
      const wait = () => {
        if (held !== turn || !lang) return;
        if (play.seeking || play.currentTime < from + 0.04) return requestAnimationFrame(wait);
        held = null;
        hindi.currentTime = play.currentTime;
        go(hindi);
      };
      wait();
    }
    subsOff();
    wake();
  }
  let jumped = 0,
    jump = 0.1,
    held = null;
  function sync() {
    // nudge whichever track is silent, so the correction is never heard
    const lead = lang === "hi" ? hindi : play,
      tail = lead === play ? hindi : play,
      d = lead.currentTime - tail.currentTime;
    if (tail.seeking || lead.seeking || held) return;
    if (tail.paused && !tail.ended) tail.play().catch(() => {});
    // A small gap closes by running a little faster or slower. Only a big one is worth a jump, which lands
    // as far ahead as the last one took, and isn't repeated before it had time to settle.
    const now = performance.now();
    if (Math.abs(d) > 1 && now - jumped > 4000) {
      jumped = now;
      tail.addEventListener("seeked", () => (jump = Math.min(0.5, (performance.now() - now) / 1000)), { once: true });
      tail.currentTime = lead.currentTime + jump;
      tail.playbackRate = 1;
    } else tail.playbackRate = Math.abs(d) > 0.02 ? 1 + clamp(d * 1.5, -0.3, 0.3) : 1;
    lead.playbackRate = 1;
  }
  btns.forEach((b) => b.addEventListener("click", () => start(b.dataset.lang)));
  play.addEventListener("ended", stop);
  hindi.addEventListener("ended", stop);
  document.addEventListener("visibilitychange", () => document.hidden && stop());
  let wake = () => {},
    filmTime = () => 10,
    pos = 0;

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    scrub.currentTime = 10.4;
    $("h1").textContent = "A film scene, taken apart";
    $(".open p").textContent =
      "streamd is a free, open source player that dubs films on your own computer. This is how it does it.";
    new IntersectionObserver(([e]) => e.isIntersecting || stop()).observe(film);
    return;
  }
  root.classList.add("live");

  /* ---------- Building the sheets ---------- */
  const stage = $("#stage"),
    make = (cls, html = "") => {
      const e = document.createElement("div");
      e.className = "item " + cls;
      e.innerHTML = html;
      stage.append(e);
      return e;
    };
  const music = make(
    "sheet music",
    "<b>Music and effects</b><div class=tape><canvas></canvas></div><div class=needle></div>",
  );
  const voices = make("sheet voices", "<b>Voices</b><div class=tape><canvas></canvas></div><div class=needle></div>");
  const strips = TONE.map((c, i) =>
    make(
      "sheet strip",
      `<div class=tape><canvas class=en></canvas><canvas class=hi></canvas>${DATA.lines
        .filter((l) => l.who === i && l.en)
        .map(
          (l) =>
            `<span class=en data-t=${l.start}>${l.en}</span><span class=hi lang=hi data-t=${l.start}>${l.hi}</span>`,
        )
        .join("")}</div><div class=needle></div>`,
    ),
  );
  const rods = [0, 1, 2].map(() => make("rod")),
    panes = [0, 1].map(() => make("rod pane"));
  const only = (data, who) =>
    data.map((v, i) =>
      DATA.lines.some((l) => l.who === who && i / 20 > l.start - 0.1 && i / 20 < l.end + 0.15) ? v : 0,
    );
  const sample = (d, t) => {
    const x = clamp(t * 20, 0, d.length - 1.001),
      i = x | 0;
    return lerp(d[i], d[i + 1], x - i);
  };
  function tape(c, data, pps, h, mid, amp, color) {
    const k = Math.min(devicePixelRatio, 2, 15000 / (30 * pps)),
      g = c.getContext("2d");
    c.width = 30 * pps * k;
    c.height = h * k;
    c.style.width = 30 * pps + "px";
    c.parentNode.style.width = 30 * pps + "px";
    g.scale(k, k);
    g.fillStyle = color;
    const n = 1200,
      step = (30 * pps) / n;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0.6, sample(data, i / 40) ** 0.85 * amp);
      g.fillRect(i * step, mid - a, step * 0.58, a * 2);
    }
  }

  /* ---------- Layout and camera: each thing has poses at scroll positions, one unit is 0.8 of a screen ---------- */
  const END = 16.6,
    UNIT = 0.8;
  let W,
    H,
    phone,
    L = {},
    K = new Map();
  const ink = $("#ink"),
    g = ink.getContext("2d"),
    enP = $(".speech.en"),
    hiP = $(".speech.hi");
  for (const p of [enP, hiP]) {
    const ws = p.textContent.split(" ");
    p.innerHTML = ws.map((w) => `<span>${w}</span>`).join(" ");
    let n = 0;
    const all = ws.reduce((a, w) => a + w.length + 1, 0);
    p.w = [...p.children].map((e, i) => {
      const a = n / all;
      n += ws[i].length + 1;
      return { e, s: ws[i], a, b: n / all };
    });
  }
  const Z = { x: 0, y: 0, z: 0, rx: 0, rz: 0, lx: 0, ly: 0, lz: 0, s: 1, sy: 1, o: 1 },
    P = (...o) => Object.assign({}, Z, ...o);
  function at(keys, p) {
    if (p <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++)
      if (p < keys[i][0]) {
        const [a, from] = keys[i - 1],
          [b, to, e = inOut] = keys[i],
          k = e((p - a) / (b - a)),
          r = {};
        for (const q in Z) r[q] = lerp(from[q], to[q], k);
        return r;
      }
    return keys[keys.length - 1][1];
  }
  function layout() {
    W = innerWidth;
    H = $("#pin").clientHeight;
    phone = W <= 760;
    $("#run").style.height = H * (END * UNIT + 1) + "px";
    const size = (e, w, h) => {
      e.style.width = w + "px";
      e.style.height = h + "px";
      e.style.marginLeft = -w / 2 + "px";
      e.style.marginTop = -h / 2 + "px";
    };
    const cw = Math.max(W, H * AR),
      Fw = phone ? W * 0.86 : Math.min(W * 0.47, H * 0.78),
      Fh = Fw / AR,
      R = phone ? 1.45 : 1.4,
      Sw = Fw * R,
      Sh = (Fh * R) / 3,
      pps = phone ? 130 : 165;
    const gap = phone ? 150 : H * 0.25,
      nx = Fw * 0.42;
    L = { cw, Fw, Fh, Sw, Sh, pps, gap, nx };
    size(film, cw, cw / AR);
    size($("#page"), Sw, Sh);
    size(music, Fw, Fh);
    size(voices, Fw, Fh);
    strips.forEach((s) => size(s, Sw, Sh));
    tape(music.querySelector("canvas"), DATA.music, pps / R, Fh, Fh * 0.56, Fh * 0.33, "#b4b4b0");
    tape(voices.querySelector("canvas"), DATA.voices, pps / R, Fh, Fh * 0.56, Fh * 0.36, "#0e0e0f");
    strips.forEach((s, i) => {
      const [a, b] = s.querySelectorAll("canvas");
      for (const [c, d] of [
        [a, DATA.voices],
        [b, DATA.hindi],
      ])
        tape(c, only(d, i), pps, Sh, Sh * 0.65, Sh * 0.27, TONE[i]);
      s.querySelectorAll("span").forEach((e) => (e.style.left = e.dataset.t * pps + "px"));
      s.querySelector(".needle").style.left = nx * R + "px";
    });
    music.querySelector(".needle").style.left = voices.querySelector(".needle").style.left = nx + "px";
    rods.forEach((r) => size(r, 1.5, gap));
    panes.forEach((r) => size(r, gap, Fh));
    for (const r of rods) r.style.marginTop = "0";

    // The close look at one line
    const x0 = phone ? 20 : Math.max(20, W * 0.04),
      ww = W - 2 * x0,
      fs = phone ? 33 : Math.min(W * 0.064, H * 0.102),
      iw = phone ? W - 40 : Math.min(W * 0.46, H * 0.74),
      ih = iw / AR;
    const iy = phone ? 64 : 88,
      ty = phone ? iy + ih + 148 : iy + ih + H * 0.035;
    root.style.setProperty("--capy", iy + ih + 22 + "px");
    for (const p of [enP, hiP]) {
      p.style.cssText = `left:${x0}px;top:${ty}px;width:${ww}px;font-size:${p === hiP ? fs * 0.94 : fs}px;line-height:${fs * 1.2}px`;
    }
    const th = Math.max(enP.offsetHeight, hiP.offsetHeight),
      wb = H - (phone ? 72 : 76),
      wt = ty + th + 16,
      wy = (wt + wb) / 2,
      amp = Math.min((wb - wt) / 2, H * (phone ? 0.115 : 0.15));
    Object.assign(L, { x0, ww, ty, th, wy, amp, fs });

    const cx = phone ? 0 : W * 0.19,
      rot = { rx: 57, rz: -31 },
      iso = { ...rot, x: cx, y: phone ? -H * 0.14 : -H * 0.005 };
    const who = {
        rx: phone ? 40 : 46,
        rz: phone ? -12 : -17,
        x: phone ? W * 0.12 : W * 0.19,
        y: phone ? -H * 0.08 : H * 0.085,
      },
      drop = { ...rot, x: cx, y: phone ? -H * 0.02 : H * 0.17 };
    const fk = Fw / cw,
      sk = 1 / R,
      close = ww / (B - A) / pps,
      sx = (x) => x - W / 2 - (nx * R - Sw / 2) * close;
    const fFlat = P({ x: phone ? cw * 0.08 : 0 }),
      fLast = P({ x: phone ? -cw * 0.07 : 0 }),
      fIso = P(iso, { lz: gap, s: fk }),
      fWho = P(who, {
        s: fk * (phone ? 0.9 : 0.95),
        ly: -Sh * 1.5 - Fh * 0.55,
        lz: phone ? 110 : 130,
        lx: phone ? -W * 0.1 : 0,
      }),
      fIn = P({ x: phone ? 0 : W / 2 - x0 - iw / 2, y: iy + ih / 2 - H / 2, z: 1, s: iw / cw }),
      fDrop = P(drop, { s: fk });
    const pw = Math.min(W, (H - (phone ? 330 : 260)) * AR),
      fPlay = P({ s: pw / cw, y: phone ? -H * 0.11 : 62 + pw / AR / 2 - H / 2 });
    K.set(film, [
      [1.1, fFlat],
      [2.15, fIso],
      [4, fIso],
      [5, fWho],
      [5.7, fWho],
      [6.6, fIn],
      [11.4, fIn],
      [12.3, fDrop],
      [14.5, fDrop],
      [15.3, fLast],
      [15.5, fLast],
      [16.1, fPlay],
    ]);
    const under = (o) => P(iso, { lz: gap - 1.5, o: 0 }, o);
    K.set(music, [
      [2.2, under()],
      [2.3, under({ o: 1 })],
      [3, P(iso)],
      [4, P(iso)],
      [4.7, P(iso, { lx: -W * 0.2, lz: -gap * 1.5, o: 0 })],
      [11.5, P(drop, { lz: gap * 2.6, o: 0 })],
      [12.2, P(drop, { lz: gap * 0.8 })],
    ]);
    K.set(voices, [
      [2.55, under({ lz: -1.5 })],
      [2.65, under({ lz: -1.5, o: 1 })],
      [3.35, P(iso, { lz: -gap })],
      [4, P(iso, { lz: -gap })],
      [4.35, P(iso, { lz: -gap, o: 0 }), lin],
    ]);
    strips.forEach((s, i) => {
      const packed = P(iso, { lz: -gap - 0.5, ly: ((i - 1) * Fh) / 3, s: sk }),
        fan = P(who, { ly: (i - 1) * (Sh + (phone ? 16 : 14)), lz: (1 - i) * 14, s: phone ? 1 : 0.9 }),
        away = P(who, { ly: (i - 1) * Sh * 3.4, lz: 260, s: 1.9, o: 0 });
      const up = P(drop, { lz: gap * (1.15 + [1, 2, 0][i] * 0.3), ly: ((i - 1) * Fh) / 3, s: sk }),
        sky = P(up, { lz: gap * 2.8, o: 0 });
      K.set(
        s,
        i === 1
          ? [
              [3.98, P(packed, { o: 0 })],
              [4, packed],
              [4.9, fan],
              [5.7, fan],
              [6.6, P({ x: sx(x0), y: wy - H / 2 - Sh * 0.15 * close, s: close })],
              [11.4, P({ x: sx(x0 + ww), y: wy - H / 2 - Sh * 0.15 * close, s: close })],
              [12.3, up],
            ]
          : [
              [3.98, P(packed, { o: 0 })],
              [4, packed],
              [4.9 + i * 0.05, fan],
              [5.7, fan],
              [6.3, away],
              [11.5, sky],
              [12.3, up],
            ],
      );
      if (i === 1) {
        L.tall = (wy * 2 + 80) / (Sh * close);
        L.wide = Math.max(1, (W + 40 + 2 * Math.max(Math.abs(sx(x0)), Math.abs(sx(x0 + ww)))) / (Sw * close));
      }
    });
    L.iso = iso;
    const dpr = Math.min(devicePixelRatio, 2);
    ink.width = W * dpr;
    ink.height = H * dpr;
    L.dpr = dpr;
    slice(enP);
    slice(hiP);
  }

  /* ---------- The words, cut into thin upright slices, which fall and become the bars of the voice ---------- */
  function slice(p) {
    const d = L.dpr,
      c = p.c || (p.c = document.createElement("canvas")),
      pad = 20,
      w = L.ww + pad * 2,
      h = p.offsetHeight + pad * 2;
    c.width = Math.ceil(w * d);
    c.height = Math.ceil(h * d);
    const q = c.getContext("2d", { willReadFrequently: true }),
      st = getComputedStyle(p);
    q.scale(d, d);
    q.fillStyle = "#0e0e0f";
    q.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    if ("letterSpacing" in q) q.letterSpacing = st.letterSpacing === "normal" ? "0px" : st.letterSpacing;
    const probe = document.createElement("i");
    probe.style.cssText = "display:inline-block;width:0;height:0";
    p.w[0].e.prepend(probe);
    const base = probe.offsetTop - p.w[0].e.offsetTop;
    probe.remove();
    p.s = [];
    p.pad = pad;
    const lh = parseFloat(st.lineHeight);
    for (const o of p.w) q.fillText(o.s, o.e.offsetLeft + pad, o.e.offsetTop + base + pad);
    const px = q.getImageData(0, 0, c.width, c.height).data,
      step = Math.round((phone ? 3 : 5) * d);
    for (const o of p.w) {
      const l = Math.round((o.e.offsetLeft + pad - 1) * d),
        n = Math.ceil(((o.e.offsetWidth + 3) * d) / step),
        y0 = Math.round((o.e.offsetTop + pad + (o.e.offsetHeight - lh) / 2 - lh * 0.1) * d),
        y1 = Math.min(c.height, Math.round(y0 + lh * 1.2 * d));
      for (let i = 0; i < n; i++) {
        const x = l + i * step;
        let a = 1e9,
          b = -1;
        for (let y = Math.max(0, y0); y < y1; y++)
          for (let k = 0; k < step; k += 2)
            if (px[(y * c.width + x + k) * 4 + 3] > 40) {
              a = Math.min(a, y);
              b = y;
            }
        if (b < 0) continue;
        p.s.push({ x, w: step, y: a - 1, h: b - a + 3, f: lerp(o.a, o.b, i / n) });
      }
    }
  }
  const ease2 = (x) => x * x * (1.6 - 0.6 * x);
  function words(u) {
    const d = L.dpr,
      { x0, ww, wy, amp } = L;
    for (const p of [enP, hiP]) {
      const hi = p === hiP,
        ox = (x0 - p.pad) * d,
        oy = (L.ty - p.pad) * d;
      for (const s of p.s) {
        const from = (1 - s.f) * 0.42 + (hi ? 0.33 : 0),
          m = clamp((u - from) / (hi ? 0.25 : 0.24)),
          e = hi ? 1 - out(m) : ease2(m);
        if (e >= 1 || (hi && m === 0)) continue;
        const data = hi ? DATA.hindi : DATA.voices,
          bar = Math.max(1, sample(data, lerp(A, B, s.f)) ** 0.85 * amp) * 2 * d;
        const tx = (x0 + ww * s.f) * d,
          X = lerp(ox + s.x, tx, e * e * (3 - 2 * e)),
          turn = e === 0 ? 1 : 0.28 + 0.72 * Math.abs(Math.cos(e * Math.PI * 1.5)),
          w = s.w * turn,
          h = lerp(s.h, bar, e * e),
          cy = lerp(oy + s.y + s.h / 2, wy * d, e),
          full = hi ? 0.4 : 1;
        if (e === 0) {
          g.globalAlpha = full;
          g.drawImage(p.c, s.x, s.y, s.w, s.h, ox + s.x, oy + s.y, s.w, s.h);
          continue;
        }
        g.globalAlpha = (1 - e * e) * full;
        g.drawImage(p.c, s.x, s.y, s.w, s.h, X, cy - h / 2, w, h);
        g.globalAlpha = Math.sin(Math.min(1, e * 1.25) * Math.PI * 0.5) * 0.5 * (e > 0.85 ? (1 - e) / 0.15 : 1);
        g.fillStyle = TONE[1];
        g.fillRect(X, cy - h / 2, w * 0.8, h);
      }
    }
    g.globalAlpha = 1;
  }
  let inkOn = false;
  function drawInk(p, t) {
    const show = win(p, 6.45, 11.55, 0.15);
    if (!show) {
      if (inkOn) {
        g.clearRect(0, 0, ink.width, ink.height);
        inkOn = false;
      }
      return;
    }
    inkOn = true;
    const d = L.dpr,
      { x0, ww, wy } = L,
      u = seg(p, 8.1, 10.1),
      k = ww / (B - A),
      n = phone ? 110 : 226,
      step = ww / n;
    const grow = Math.min(seg(p, 6.5, 6.9), 1 - seg(p, 11.1, 11.45)),
      amp = lerp((L.Sh * 0.27 * k) / L.pps, L.amp, inOut(grow));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, ink.width, ink.height);
    const head = (t - A) / (B - A);
    g.fillStyle = TONE[1];
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n,
        tt = lerp(A, B, f),
        m = Math.max(0, (u - (1 - f) * 0.42 - 0.17) / 0.3),
        mix = m <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-4.6 * m) * Math.cos(8 * m) * (1 - clamp((u - 0.9) / 0.1));
      const a = sample(DATA.voices, tt) ** 0.85,
        b = sample(DATA.hindi, tt) ** 0.85,
        thud = m > 0 && u < 1 ? Math.exp(-9 * m) * Math.sin(m * 16) * 0.22 : 0,
        h = Math.max(0.012, lerp(a, b, mix) + thud) * amp;
      g.globalAlpha = show * lerp(0.34, 1, clamp((head - f) * 40 + 0.5));
      g.fillRect((x0 + i * step) * d, (wy - h) * d, step * 0.56 * d, h * 2 * d);
    }
    g.globalAlpha = show;
    g.fillStyle = "#0e0e0f";
    g.fillRect((x0 + ww * clamp(head)) * d - d * 0.75, (wy - L.amp - 10) * d, 1.5 * d, (L.amp * 2 + 20) * d);
    if (u > 0 && u < 1) words(u);
  }

  /* ---------- One frame ---------- */
  const TIME = [
    [0, 0],
    [1.2, 3.4],
    [2.5, 5.4],
    [4, 7.6],
    [4.6, 8.7],
    [5.25, 21.3],
    [5.6, 21.3],
    [6.5, A],
    [8, B],
    [8.2, B],
    [9.7, A],
    [10.1, A],
    [11.3, B],
    [11.4, B],
    [12.3, 7.3],
    [14.5, 9.7],
    [16.2, 9.9],
  ];
  filmTime = (p) => {
    for (let i = 1; i < TIME.length; i++)
      if (p < TIME[i][0]) {
        const [a, x] = TIME[i - 1],
          [b, y] = TIME[i];
        return lerp(x, y, (p - a) / (b - a));
      }
    return 9.9;
  };
  const capEls = [
    [".c-one", 1.98, 2.85],
    [".c-split", 2.9, 4.1],
    [".c-who", 4.4, 5.85],
    [".c-line", 6.4, 8.45],
    [".c-again", 8.55, 11.6],
    [".c-back", 12, 14.75],
    [".c-hear", 15.85, 99],
  ].map(([s, a, b]) => [$(s), a, b]);
  const $page = $("#page"),
    ORDER = [1, 2, 0],
    HIT = [12.55, 13, 13.4, 13.8],
    FALL = 0.42,
    open = $(".open"),
    shade = $(".shade"),
    bar = $("#bar"),
    range = $("#bar input"),
    clock = $("#clock");
  const h1 = $("h1");
  h1.setAttribute("aria-label", h1.textContent);
  h1.innerHTML = h1.textContent
    .split(" ")
    .map((w) => `<span aria-hidden=true>${w}</span>`)
    .join(" ");
  const hw = [...h1.children];
  const set = (e, k, v) => {
    const c = e.$ || (e.$ = {});
    if (c[k] !== v) {
      c[k] = v;
      k[0] === "-" ? e.style.setProperty(k, v) : (e.style[k] = v);
    }
  };
  // The mouse or the phone turns whatever stands at an angle. What lies flat stays put, so the words keep their place.
  const tf = (o) =>
    `translate3d(${o.x.toFixed(2)}px,${o.y.toFixed(2)}px,${o.z.toFixed(2)}px) rotateX(${(o.rx - (around.y * 7 * o.rx) / 57).toFixed(3)}deg) rotateZ(${(o.rz - (around.x * 11 * o.rx) / 57).toFixed(3)}deg) translate3d(${o.lx.toFixed(2)}px,${o.ly.toFixed(2)}px,${o.lz.toFixed(2)}px)`;
  function show(e, o) {
    set(e, "opacity", o.toFixed(3));
    set(e, "visibility", o > 0.002 ? "visible" : "hidden");
  }
  const spring = (x) => (x <= 0 ? 0 : Math.sin(x * 13) * Math.exp(-x * 7));
  function frame(p) {
    const t = filmTime(p),
      F = { ...at(K.get(film), p) }; // a copy: at the ends `at` hands out the pose itself
    let sink = 0;
    HIT.forEach((h, i) => (sink += spring((p - h - FALL) * 1.5) * (i ? 20 : 30)));
    if (p > 14.5) sink *= 1 - seg(p, 14.5, 14.8);
    F.lz -= sink;
    if (sink) F.rx = F.rx + sink * 0.09;
    // While the film fills the window it leans a little, and is a little larger so its edge stays out of sight
    const full = seg(F.s, 0.9, 1);
    if (full) {
      F.s *= 1 + 0.035 * full;
      F.x -= around.x * 16 * full;
      F.y -= around.y * 12 * full;
    }
    const hitOf = (e) => (e === music ? 0 : ORDER[strips.indexOf(e)] + 1);
    for (const [e, keys] of K) {
      let o = e === film ? F : { ...at(keys, p) };
      if (p > 12.3 && (e === music || strips.includes(e))) {
        const h = HIT[hitOf(e)],
          f = seg(p, h, h + FALL),
          q = seg(p, h + FALL + 0.05, h + FALL + 0.4);
        o.lz = f < 1 ? lerp(o.lz, 2 + hitOf(e) * 0.5, f * f) : F.lz + 2 + hitOf(e) * 0.5;
        if (f === 1) o.rx = F.rx;
        o.o = 1 - q;
      }
      show(e, o.o);
      if (o.o > 0.002) set(e, "transform", tf(o) + ` scale(${o.s.toFixed(4)},${(o.s * o.sy).toFixed(4)})`);
    }
    // The chosen strip opens out into the page, and folds up again afterwards
    const page = $page,
      tall = Math.min(inOut(seg(p, 5.75, 6.5)), 1 - inOut(seg(p, 11.45, 12.15))),
      ps = at(K.get(strips[1]), p);
    show(page, tall > 0 && p < 12.15 ? 1 : 0);
    if (tall > 0)
      set(
        page,
        "transform",
        tf({ ...ps, lz: ps.lz - 2 }) +
          ` scale(${(ps.s * lerp(1, L.wide, tall)).toFixed(4)},${(ps.s * lerp(1, L.tall, tall)).toFixed(4)})`,
      );
    // Drawing lines between the sheets, and the playhead cutting down through them
    const M = at(K.get(music), p),
      V = at(K.get(voices), p),
      lo = p < 2.95 && V.o === 0 ? M.lz : V.lz,
      lines = win(p, 2.3, 4.3, 0.25),
      up = win(p, 2.9, 4.2, 0.25);
    [
      [-0.5, 0.5],
      [0.5, 0.5],
      [0.5, -0.5],
    ].forEach(([a, b], i) => {
      show(rods[i], lines);
      if (lines)
        set(
          rods[i],
          "transform",
          tf(P(L.iso, { lx: a * L.Fw, ly: b * L.Fh, lz: L.gap })) +
            ` rotateX(-90deg) scaleY(${((L.gap - Math.min(lo, M.lz)) / L.gap).toFixed(3)})`,
        );
    });
    panes.forEach((e, i) => {
      show(e, up);
      if (up)
        set(e, "transform", tf(P(L.iso, { lx: L.nx - L.Fw / 2, lz: i ? -L.gap / 2 : L.gap / 2 })) + " rotateY(90deg)");
    });
    const R = (L.pps * L.Fw) / L.Sw;
    for (const e of [music, voices])
      if (e.$.visibility === "visible")
        set(e.children[1], "transform", `translate3d(${(L.nx - t * R).toFixed(2)}px,0,0)`);
    for (const e of strips)
      if (e.$.visibility === "visible") {
        set(e.firstChild, "transform", `translate3d(${((L.nx * L.Sw) / L.Fw - t * L.pps).toFixed(2)}px,0,0)`);
      }
    const inClose = win(p, 6.35, 11.65, 0.2);
    if (inClose) show(strips[1], 1 - inClose);
    stage.classList.toggle("hindi", p > 9);
    root.classList.toggle("paper", p > 6.18 && p < 11.8 && $("#run").getBoundingClientRect().bottom > 60);
    drawInk(p, t);

    // Words
    const u = seg(p, 8.1, 10.1),
      f = (t - A) / (B - A),
      eo = u > 0 ? 0 : seg(p, 6.5, 6.75),
      ho = u < 1 ? 0 : 1 - seg(p, 11.3, 11.55);
    for (const [q, o] of [
      [enP, eo],
      [hiP, ho],
    ]) {
      show(q, o);
      if (o)
        for (const w of q.w) {
          const on = q === enP && p >= 8 ? 1 : q === hiP && p < 10.1 ? 0 : clamp((f - w.a) * 14 + 0.1);
          set(w.e, "opacity", lerp(0.4, 1, on).toFixed(2));
        }
    }
    const gone = seg(p, 0.25, 1.15);
    show(open, 1 - seg(p, 0.6, 1.2));
    show(shade, Math.max(1 - seg(p, 0.7, 1.3), 0));
    hw.forEach((e, i) => {
      const k = clamp(gone * 1.7 - i * 0.11);
      set(e, "transform", `translate3d(0,${(-k * k * H * 0.22).toFixed(1)}px,0)`);
      set(e, "opacity", (1 - k).toFixed(3));
    });
    for (const [e, a, b] of capEls) {
      const o = win(p, a, b);
      show(e, o);
      set(e, "transform", `translate3d(0,${((p < (a + b) / 2 ? 1 : -1) * (1 - out(o)) * 26).toFixed(1)}px,0)`);
    }

    // The picture: one seek at a time
    const last = p > 15.8;
    if (!last) {
      stop();
      film.classList.remove("playing");
    }
    const now = film.classList.contains("playing") ? play.currentTime : t;
    if (
      !film.classList.contains("playing") &&
      !scrub.seeking &&
      scrub.readyState &&
      Math.abs(scrub.currentTime - t) > 1 / 50
    )
      scrub.currentTime = t;
    set(bar, "--at", (now / 30).toFixed(4));
    set(range, "visibility", last ? "visible" : "hidden");
    if (document.activeElement !== range || lang) range.value = now;
    const s = Math.floor(now),
      txt = `0:${String(s).padStart(2, 0)} / 0:30`;
    if (clock.textContent !== txt) clock.textContent = txt;
    return film.classList.contains("playing") || Math.abs(scrub.currentTime - t) < 1 / 50 || !scrub.readyState;
  }
  let tick = 0,
    before = 0;
  const scroll = glide(8, 0.0001);
  const target = () => clamp(scrollY / (H * UNIT), 0, END);
  function loop(now) {
    const dt = clamp((now - before) / 1000, 0, 0.05),
      to = target();
    before = now;
    pos = scroll.follow(to, dt);
    if (lang) {
      sync();
      if ($("#run").getBoundingClientRect().bottom < H * 0.6) stop();
    }
    around.follow(dt);
    frame(pos);
    tick = pos !== to || lang || around.busy() ? requestAnimationFrame(loop) : 0;
  }
  wake = () => {
    if (!tick) {
      before = performance.now();
      tick = requestAnimationFrame(loop);
    }
  };
  addEventListener("scroll", wake, { passive: true });
  around.moved = wake;
  for (const e of ["seeked", "loadeddata"]) scrub.addEventListener(e, wake);
  play.addEventListener("seeked", wake);
  range.addEventListener("input", () => {
    film.classList.add("playing");
    play.currentTime = hindi.currentTime = Math.min(29.9, +range.value);
    wake();
  });
  addEventListener(
    "touchstart",
    () =>
      scrub
        .play()
        .then(() => scrub.pause())
        .catch(() => {}),
    { once: true, passive: true },
  ); // phones only show sought frames once a video has played
  let lastW = 0,
    lastH = 0;
  const relayout = () => {
    if (innerWidth === lastW && $("#pin").clientHeight === lastH) return;
    lastW = innerWidth;
    lastH = $("#pin").clientHeight;
    layout();
    pos = scroll.jump(target());
    wake();
  };
  addEventListener("resize", relayout);
  Promise.all([document.fonts.load("100 60px Inter"), document.fonts.load("400 16px Inter")])
    .catch(() => {})
    .then(() => {
      lastW = 0;
      relayout();
    });
  relayout();
})();
