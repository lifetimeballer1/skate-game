extends Node3D

const PLAYER_SCRIPT = preload("res://scripts/player.gd")
const WORLD_HALF_SIZE := 180.0

var _hud_label: Label
var _hud_elapsed := 0.0

func _ready() -> void:
	_build_environment()
	_build_street()
	_build_test_block()
	_spawn_player()
	_build_debug_hud()

func _build_environment() -> void:
	var world_environment := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.66, 0.72, 0.78)
	environment.ambient_light_energy = 0.8
	world_environment.environment = environment
	add_child(world_environment)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48.0, -32.0, 0.0)
	sun.light_energy = 1.1
	add_child(sun)

func _build_street() -> void:
	_add_box("Ground", Vector3(0.0, -0.35, 0.0), Vector3(WORLD_HALF_SIZE * 2.0, 0.5, WORLD_HALF_SIZE * 2.0), Color(0.22, 0.31, 0.2), true)
	_add_box("US72_TestRoad", Vector3(0.0, -0.06, 0.0), Vector3(14.0, 0.12, WORLD_HALF_SIZE * 2.0), Color(0.16, 0.17, 0.18), false)
	_add_box("RoadShoulder_Left", Vector3(-8.2, -0.03, 0.0), Vector3(2.2, 0.18, WORLD_HALF_SIZE * 2.0), Color(0.48, 0.45, 0.37), false)
	_add_box("RoadShoulder_Right", Vector3(8.2, -0.03, 0.0), Vector3(2.2, 0.18, WORLD_HALF_SIZE * 2.0), Color(0.48, 0.45, 0.37), false)
	for z in range(-160, 161, 20):
		_add_box("RoadMarking", Vector3(0.0, 0.012, float(z)), Vector3(0.18, 0.025, 7.0), Color(0.86, 0.82, 0.64), false)

func _build_test_block() -> void:
	var building_colors := [Color(0.55, 0.48, 0.38), Color(0.64, 0.59, 0.48), Color(0.42, 0.45, 0.44)]
	for i in range(8):
		var side := -1.0 if i % 2 == 0 else 1.0
		var row := floori(float(i) / 2.0)
		var x := side * (20.0 + float(row % 2) * 5.0)
		var z := -54.0 + float(row) * 34.0
		var width := 13.0 + float(i % 3) * 3.0
		var depth := 15.0 + float((i + 1) % 3) * 2.0
		var height := 5.0 + float(i % 3) * 1.2
		_add_box("GrayboxBuilding_%02d" % i, Vector3(x, height * 0.5, z), Vector3(width, height, depth), building_colors[i % building_colors.size()], true)

func _spawn_player() -> void:
	var player := CharacterBody3D.new()
	player.name = "Player"
	player.set_script(PLAYER_SCRIPT)

	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.42
	capsule.height = 1.8
	collision.shape = capsule
	collision.position.y = 0.9
	player.add_child(collision)

	var mesh_instance := MeshInstance3D.new()
	var capsule_mesh := CapsuleMesh.new()
	capsule_mesh.radius = 0.42
	capsule_mesh.height = 1.8
	mesh_instance.mesh = capsule_mesh
	mesh_instance.position.y = 0.9
	var player_material := StandardMaterial3D.new()
	player_material.albedo_color = Color(0.12, 0.24, 0.42)
	mesh_instance.material_override = player_material
	player.add_child(mesh_instance)

	var pivot := Node3D.new()
	pivot.name = "CameraPivot"
	pivot.position.y = 1.45
	player.add_child(pivot)

	var camera := Camera3D.new()
	camera.position = Vector3(0.0, 1.1, 5.8)
	camera.rotation.x = -0.12
	camera.current = true
	pivot.add_child(camera)

	player.position = Vector3(0.0, 0.1, 42.0)
	add_child(player)

func _build_debug_hud() -> void:
	var canvas := CanvasLayer.new()
	canvas.name = "PerformanceHUD"
	add_child(canvas)
	_hud_label = Label.new()
	_hud_label.position = Vector2(16.0, 14.0)
	_hud_label.add_theme_font_size_override("font_size", 18)
	_hud_label.add_theme_color_override("font_color", Color(1.0, 1.0, 1.0))
	_hud_label.add_theme_color_override("font_shadow_color", Color(0.0, 0.0, 0.0, 0.9))
	_hud_label.add_theme_constant_override("shadow_offset_x", 2)
	_hud_label.add_theme_constant_override("shadow_offset_y", 2)
	canvas.add_child(_hud_label)

func _process(delta: float) -> void:
	_hud_elapsed += delta
	if _hud_elapsed < 0.5:
		return
	_hud_elapsed = 0.0
	var static_mb := float(Performance.get_monitor(Performance.MEMORY_STATIC)) / 1048576.0
	var peak_mb := float(Performance.get_monitor(Performance.MEMORY_STATIC_MAX)) / 1048576.0
	var fps := Engine.get_frames_per_second()
	_hud_label.text = "FPS: %d   Static RAM: %.1f MB   Peak: %.1f MB" % [fps, static_mb, peak_mb]

func _add_box(object_name: String, position: Vector3, size: Vector3, color: Color, collision_enabled: bool) -> void:
	var body: StaticBody3D
	if collision_enabled:
		body = StaticBody3D.new()
	else:
		body = StaticBody3D.new()
	body.name = object_name
	body.position = position
	var mesh_instance := MeshInstance3D.new()
	var box_mesh := BoxMesh.new()
	box_mesh.size = size
	mesh_instance.mesh = box_mesh
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	mesh_instance.material_override = material
	body.add_child(mesh_instance)
	if collision_enabled:
		var shape_node := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		shape_node.shape = shape
		body.add_child(shape_node)
	add_child(body)
