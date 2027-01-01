extends VehicleBody3D
## Starter 4x4 controller for Godot 4 (pair with apex_overland_4x4.glb)

@export var max_engine_force: float = 420.0
@export var max_brake_force: float = 18.0
@export var max_steer_angle: float = 0.52

var gear: int = 1 # -1=R, 0=N, 1..4

func _physics_process(delta: float) -> void:
	var throttle := Input.get_axis("ui_down", "ui_up")
	var steer_target := Input.get_axis("ui_right", "ui_left") * max_steer_angle
	steering = move_toward(steering, steer_target, delta * 3.0)

	if gear == 0:
		engine_force = 0.0
	else:
		var gear_mult := 1.0 if gear < 0 else (1.0 / float(gear)) * 1.4
		engine_force = throttle * max_engine_force * gear_mult * signf(float(gear))

	brake = max_brake_force if Input.is_action_pressed("ui_select") else 0.0
