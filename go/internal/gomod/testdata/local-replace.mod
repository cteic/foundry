module example.com/replace

go 1.27.0

toolchain go1.27.4

require (
	example.com/lib v1.2.0
	example.com/fork v1.0.0
)

replace example.com/lib => ../lib

replace example.com/fork => example.com/fork-fixed v1.0.1
