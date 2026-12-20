extends CharacterBody3D
class_name RogersvillePlayer

const WALK_SPEED := 7.0
const SPRINT_SPEED := 11.0
const JUMP_VELOCITY := 5.0
const LOOK_SENSITIVITY := 0.0025
const STICK_LOOK_SPEED := 2.2
const STICK_DEADZONE := 0.16

var gravity: float = float(ProjectSettings.get_setting("physics/3d/default_gravity"))
var camera_pitch := -0.18
var active_joypad := -1

@onready var camera_pivot: Node3D = $CameraPivot

func _ready() -> void:
	for joypad_id in Input.get_connected_joypads():
		active_joypad = joypad_id
		break
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		rotate_y(-event.relative.x * LOOK_SENSITIVITY)
		camera_pitch = clampf(camera_pitch - event.relative.y * LOOK_SENSITIVITY, -0.85, 0.35)
		camera_pivot.rotation.x = camera_pitch
	elif event.is_action_pressed("ui_cancel"):
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif event is InputEventMouseButton and event.pressed:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _physics_process(delta: float) -> void:
	var input_vector := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var look_vector := Vector2.ZERO
	var sprinting := false

	var pads := Input.get_connected_joypads()
	if not pads.is_empty():
		active_joypad = pads[0]
		var left_x := Input.get_joy_axis(active_joypad, JOY_AXIS_LEFT_X)
		var left_y := Input.get_joy_axis(active_joypad, JOY_AXIS_LEFT_Y)
		if Vector2(left_x, left_y).length() > STICK_DEADZONE:
			input_vector = Vector2(left_x, left_y)
		var right_x := Input.get_joy_axis(active_joypad, JOY_AXIS_RIGHT_X)
		var right_y := Input.get_joy_axis(active_joypad, JOY_AXIS_RIGHT_Y)
		look_vector = Vector2(right_x, right_y)
		sprinting = Input.is_joy_button_pressed(active_joypad, JOY_BUTTON_RIGHT_SHOULDER)
		if Input.is_joy_button_pressed(active_joypad, JOY_BUTTON_A):
			if is_on_floor():
				velocity.y = JUMP_VELOCITY
	else:
		if Input.is_action_just_pressed("jump") and is_on_floor():
			velocity.y = JUMP_VELOCITY
		sprinting = Input.is_key_pressed(KEY_SHIFT)

	if look_vector.length() > STICK_DEADZONE:
		rotate_y(-look_vector.x * STICK_LOOK_SPEED * delta)
		camera_pitch = clampf(camera_pitch + look_vector.y * STICK_LOOK_SPEED * delta, -0.85, 0.35)
		camera_pivot.rotation.x = camera_pitch

	if not is_on_floor():
		velocity.y -= gravity * delta

	var direction := (transform.basis * Vector3(input_vector.x, 0.0, input_vector.y)).normalized()
	var target_speed := SPRINT_SPEED if sprinting else WALK_SPEED
	if direction:
		velocity.x = direction.x * target_speed
		velocity.z = direction.z * target_speed
	else:
		velocity.x = move_toward(velocity.x, 0.0, WALK_SPEED * 5.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, WALK_SPEED * 5.0 * delta)

	move_and_slide()
